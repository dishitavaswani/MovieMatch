import { readFileSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';

const path = name => fileURLToPath(new URL('../data/ml-32m/replay-' + name + '.json', import.meta.url));
process.env.MOVIEMATCH_NEURAL = './data/ml-32m/replay-model.json';
process.env.MOVIEMATCH_CONTENT_PATH = './data/ml-32m/replay-content.json';
process.env.MOVIEMATCH_MODEL = path('catalog');
if (!process.argv.includes('--cached') && !process.argv.includes('--prepared')) {
  execFileSync(process.execPath, ['scripts/train-neural.js', '--replay32'], { stdio: 'inherit' });
  execFileSync('python', ['scripts/content.py', '--replay32'], { stdio: 'inherit' });
}
if (!process.argv.includes('--cached')) {
  execFileSync(process.execPath, ['scripts/train-movielens.js', '--neural=0.75', '--replay32'], { stdio: 'inherit' });
}
const { movies, modelInfo, languages } = await import('../catalog.js');
const { train, neuralProfile, nextDiscovery } = await import('../model.js');
const { replay } = await import('./simulate-nights.js');
const lookup = new Map(movies.map(movie => [movie.movieLensId, movie]));
const training=process.argv.includes('--train-attention');
const histories = JSON.parse(readFileSync(new URL(training?'../data/ml-32m/attention-training.json':'../data/ml-32m/replay.json', import.meta.url)));
const profiles = histories.map(history => {
  history.sort((a, b) => a[2] - b[2]);
  return { cards: history.slice(0, 24), later: new Map(history.slice(24).map(([id, rating]) => [lookup.get(id), rating])),
    times: new Map(history.slice(24).map(([id, , time]) => [lookup.get(id), time])) };
});
function initialize(person, withGenres = true) {
  const cards = person.cards.map(([id]) => lookup.get(id));
  const labels = new Map(person.cards.map(([id, rating]) => [lookup.get(id), rating >= 4 ? 'like' : 'pass']));
  const liked = cards.slice(0, 2).filter(m => labels.get(m) === 'like');
  const seeds = withGenres ? [...new Set(liked.flatMap(m => m.genres))].slice(0, 4) : [];
  person.filters = { languages: [...new Set(liked.map(m => m.language).filter(code => Object.hasOwn(languages, code)))] };
  const reserved = cards.slice(0, 12).filter((_, i) => i % 2).map(m => m.id);
  const votes = {};
  for (const [i, card] of cards.slice(0, 12).entries()) {
    const chosen = i && i % 2 === 0 ? nextDiscovery(votes, seeds, reserved, cards) : card;
    votes[chosen.id] = labels.get(chosen);
  }
  person.votes=votes;
  person[withGenres ? 'neural' : 'plain'] = neuralProfile(votes, train(votes, seeds), modelInfo.neuralFraction);
}
if (training) {
  const {fit}=await import('./train-attention.js');
  fit(profiles,initialize);
  process.exit(0);
}
if (process.argv.includes('--groups')) {
  const { simulateGroups } = await import('./groups.js');
  simulateGroups(profiles,initialize);
  process.exit(0);
}
const pairs = [];
const taken = new Set();
for (const [i, a] of profiles.entries()) {
  if (taken.has(a)) continue;
  for (let j = i + 1; j < profiles.length; j++) {
    const b = profiles[j];
    if (taken.has(b)) continue;
    const pool = [...a.later.keys()].filter(movie => b.later.has(movie));
    if (pool.length < 300) continue;
    taken.add(a);
    taken.add(b);
    pairs.push({ a, b, pool, liked: movie => a.later.get(movie) >= 4 && b.later.get(movie) >= 4 });
    break;
  }
}
assert.equal(taken.size, pairs.length * 2);
console.log('Eligible disjoint pairs', pairs.length);
for (const person of taken) initialize(person);
if (process.argv.includes('--fixed')) {
  const { compareFixed } = await import('./fixed.js');
  compareFixed(pairs);
} else if (process.argv.includes('--refill')) {
  const { compareRefill } = await import('./refill.js');
  compareRefill(pairs);
} else if (process.argv.includes('--preferences')) {
  for (const person of taken) initialize(person, false);
  const { comparePreferences } = await import('./preferences.js');
  comparePreferences(pairs);
} else if (process.argv.includes('--choices')) {
  const { compareChoices } = await import('./choices.js');
  compareChoices(pairs);
} else if (process.argv.includes('--retrieval')) {
  const { compare } = await import('./compare-retrieval.js');
  compare(pairs);
} else if (process.argv.includes('--diagnose')) {
  const { diagnose } = await import('./diagnose.js');
  diagnose(pairs);
} else replay(pairs, 30, report => {
  writeFileSync('data/replay-results.json', JSON.stringify(report, null, 2));
  console.log(report.windows, report.trend95);
});
