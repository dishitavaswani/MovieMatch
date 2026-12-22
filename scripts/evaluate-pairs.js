import { writeFile, unlink } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { Worker, workerData, parentPort } from 'node:worker_threads';

// Isolate the two catalog imports so each stage uses its own embeddings.
async function run(model, rows, stage) {
  const file = join(tmpdir(), 'moviematch-' + process.pid + '-' + stage + '.json');
  await writeFile(file, JSON.stringify(model), { flag: 'wx' });
  try {
    return await new Promise((resolve, reject) => {
      const worker = new Worker(new URL(import.meta.url), {
        workerData: { rows, stage }, env: { ...process.env, MOVIEMATCH_MODEL: file }
      });
      worker.once('message', resolve);
      worker.once('error', reject);
    });
  } finally {
    await unlink(file);
  }
}

export const fitGroup = (model, rows) => run(model, rows, 'fit');
export const evaluate = (model, rows) => run(model, rows, process.argv.includes('--nights') ? 'nights' : 'evaluate');

function *pairs(profiles) {
  for (const [index, a] of profiles.entries()) {
    for (const b of profiles.slice(index + 1)) {
      const pool = [...a.later.keys()].filter(movie => b.later.has(movie));
      if (pool.length < 10) continue;
      const liked = movie => a.later.get(movie) >= 4 && b.later.get(movie) >= 4;
      yield { a, b, pool, liked };
    }
  }
}

function fitLogistic(samples) {
  if (!samples.length) throw Error('Missing group training data');
  const weights = samples[0].x.map(() => 0);
  for (let epoch = 0; epoch < 180; epoch++) {
    const gradient = weights.map(() => 0);
    for (const { x, y } of samples) {
      const base = Math.sqrt(x[3]);
      const offset = Math.log(base / (1 - base));
      const logit = x.reduce((sum, value, i) => sum + value * weights[i], offset);
      const error = 1 / (1 + Math.exp(-logit)) - y;
      for (let i = 0; i < weights.length; i++) gradient[i] += error * x[i];
    }
    weights.forEach((weight, i) => {
      weights[i] -= 0.8 * (gradient[i] / samples.length + (i ? 0.08 * weight : 0));
    });
  }
  console.log('Group training examples', samples.length, 'weights', weights.map(x => x.toFixed(3)));
  return weights;
}

if (workerData) {
  const { movies, modelInfo } = await import('../catalog.js');
  const { train, community, neuralProfile, groupFeatures, groupScore, nextDiscovery } = await import('../model.js');
  const lookup = new Map(movies.map(movie => [movie.movieLensId, movie]));
  const histories = new Map();
  for (const [user, id, rating, time] of workerData.rows) {
    if (!histories.has(user)) histories.set(user, []);
    histories.get(user).push({ movie: lookup.get(Number(id)), rating: Number(rating), time: Number(time) });
  }
  const profiles = [];
  for (const history of histories.values()) {
    history.sort((a, b) => a.time - b.time);
    // Both policies have the same first two observations and available titles.
    const cards = history.slice(0, 24).map(row => row.movie);
    const labels = new Map(history.map(row => [row.movie, row.rating >= 4 ? 'like' : 'pass']));
    const seeds = [...new Set(cards.slice(0, 2).filter(m => labels.get(m) === 'like')
      .flatMap(m => m.genres))].slice(0, 4);
    const fixed = {};
    const adaptive = {};
    const reserved = cards.slice(0, 12).filter((_, i) => i % 2).map(m => m.id);
    for (const [i, card] of cards.slice(0, 12).entries()) {
      fixed[card.id] = labels.get(card);
      const chosen = i && i % 2 === 0 ? nextDiscovery(adaptive, seeds, reserved, cards) : card;
      adaptive[chosen.id] = labels.get(chosen);
    }
    const profile = train(adaptive, seeds);
    const full = Object.fromEntries(cards.map(movie => [movie.id, labels.get(movie)]));
    profiles.push({ longer: modelInfo.neuralFraction && neuralProfile(full, train(full, seeds), modelInfo.neuralFraction), fixed: train(fixed, seeds), adaptive: profile,
      neural: modelInfo.neuralFraction ? neuralProfile(adaptive, profile, modelInfo.neuralFraction) : profile,
      times: new Map(history.slice(24).map(row => [row.movie, row.time])),
      later: new Map(history.slice(24).map(row => [row.movie, row.rating])) });
  }
  if (workerData.stage === 'fit') {
    const samples = [];
    for (const { a, b, pool, liked } of pairs(profiles)) {
      for (const movie of pool) {
        const x = groupFeatures(movie, a.neural.predict(movie), b.neural.predict(movie));
        samples.push({ x, y: Number(liked(movie)) });
      }
    }
    parentPort.postMessage(fitLogistic(samples));
  } else if (workerData.stage === 'nights') {
    const { simulate } = await import('./simulate-nights.js');
    parentPort.postMessage(simulate([...pairs(profiles)]));
  } else {
    let count = 0;
    const hits = { popularity: 0, fixed: 0, adaptive: 0, learned: 0, combined: 0 };
    let limited = 0;
    let ceiling = 0;
    let positiveRate = 0;
    if (modelInfo.neuralWeights) Object.assign(hits, { neural: 0, longer: 0, community: 0, uncorrected: 0 });
    for (const { a, b, pool, liked } of pairs(profiles)) {
      const positives = pool.filter(liked).length;
      limited += Number(positives < 5);
      ceiling += Math.min(5, positives);
      positiveRate += positives / pool.length;
      const ranked = pool.map(movie => {
        const left = a.fixed.predict(movie);
        const right = b.fixed.predict(movie);
        const u = a.adaptive.predict(movie);
        const v = b.adaptive.predict(movie);
        const diagnostics = {};
        if (modelInfo.neuralWeights) {
          const baseline = community(movie);
          diagnostics.community = baseline;
          diagnostics.longer = groupScore(movie, a.longer.predict(movie), b.longer.predict(movie), modelInfo.neuralWeights);
          diagnostics.uncorrected = Math.sqrt(a.neural.predict(movie) * b.neural.predict(movie));
        }
        return { movie, ...diagnostics, neural: modelInfo.neuralWeights && groupScore(movie, a.neural.predict(movie),
          b.neural.predict(movie), modelInfo.neuralWeights), popularity: movie.ratingCount, fixed: Math.sqrt(left * right),
          adaptive: Math.sqrt(u * v), learned: groupScore(movie, left, right, modelInfo.groupWeights),
          combined: groupScore(movie, u, v, modelInfo.groupWeights) };
      });
      for (const key of Object.keys(hits)) {
        ranked.sort((x, y) => y[key] - x[key] || y.popularity - x.popularity || x.movie.title.localeCompare(y.movie.title));
        hits[key] += ranked.slice(0, 5).filter(row => liked(row.movie)).length;
      }
      count++;
    }
    if (!count) throw Error('No eligible pairs');
    console.log({ limited, ceiling: ceiling / (5 * count), random: positiveRate / count });
    console.log('Pairs', count, 'Precision@5');
    for (const [name, value] of Object.entries(hits)) console.log(name, value / (5 * count));
    parentPort.postMessage(count);
  }
}
