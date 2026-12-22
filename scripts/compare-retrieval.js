import { writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { modelInfo } from '../catalog.js';
import { adjust, groupScore, newProfile, newPair, snapshotProfiles, personalized, learnNight } from '../model.js';
import { shortlist, similarity } from '../retrieval.js';

const modes = ['baseline', 'retrieve', 'diverse', 'explore'];
const mean = values => values.reduce((sum, value) => sum + value, 0) / values.length;

function evaluate(slates, mode) {
  const people = [newProfile(), newProfile()];
  const pair = newPair();
  const metrics = [];
  for (const slate of slates) {
    const completedAt = slate.at(-1).time;
    const history = snapshotProfiles(people, pair, completedAt);
    const rows = slate.map(({ movie, scores, ratings }) => {
      const individual = scores.map((value, i) => personalized(movie, value, history.individual[i]));
      const base = groupScore(movie, ...individual, modelInfo.neuralWeights);
      return { movie, individual, base, ratings, satisfaction: adjust(movie, false, base, history.pair.weights) };
    });
    const picks = shortlist(rows, 5, mode);
    assert.equal(new Set(picks.map(row => row.movie.id)).size, 5);
    const liked = row => Number(Math.min(...row.ratings) >= 4);
    const distances = picks.flatMap((row, i) => picks.slice(i+1).map(other => 1 - similarity(row.movie, other.movie)));
    metrics.push({
      hit: liked(picks[0]), p5: mean(picks.map(liked)), diversity: mean(distances),
      ratings: mean(picks.map(row => row.movie.ratingCount || 0))
    });
    learnNight(people, pair, picks[0].movie, { ...picks[0], completedAt, mutual: false });
  }
  return metrics.slice(1);
}

function summarize(results) {
  const report = {};
  for (const mode of modes) {
    const rows = results.map(row => row[mode]);
    const summary = {};
    for (const key of ['hit', 'p5', 'diversity', 'ratings']) {
      const means = rows.map(series => mean(series.map(night => night[key])));
      const deltas = means.map((value,i) => value - mean(results[i].baseline.map(night => night[key])));
      const gain = mean(deltas);
      const radius = 1.96 * Math.sqrt(mean(deltas.map(x => (x-gain)**2)) / (means.length-1));
      summary[key] = { value: mean(means), gain, interval: [gain-radius, gain+radius] };
    }
    report[mode] = summary;
  }
  return report;
}

export function compare(pairs) {
  const results = { 10: [], 20: [] };
  for (const {a,b,pool} of pairs) {
    const time = movie => Math.max(a.times.get(movie), b.times.get(movie));
    const ordered = [...pool].sort((x,y) => time(x)-time(y) || x.movieLensId-y.movieLensId)
      .slice(0,300).map(movie => ({
        movie, time: time(movie)*1000, scores: [a.neural.predict(movie), b.neural.predict(movie)],
        ratings: [a.later.get(movie), b.later.get(movie)]
      }));
    for (const size of [10,20]) {
      const slates = Array.from({length:300/size}, (_,i) => ordered.slice(i*size,(i+1)*size));
      const trial = {};
      for (const mode of modes) trial[mode] = evaluate(slates,mode);
      results[size].push(trial);
    }
  }
  const report = { pairs: pairs.length, original: summarize(results[10]), wider: summarize(results[20]) };
  writeFileSync('data/retrieval-results.json',JSON.stringify(report,null,2));
  for (const table of [report.original, report.wider]) {
    console.table(modes.map(mode => ({ mode, ...Object.fromEntries(Object.entries(table[mode]).map(([k,v]) => [k,v.value])) })));
  }
}
