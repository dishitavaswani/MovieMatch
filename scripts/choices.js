import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
import { modelInfo } from '../catalog.js';
import { adjust, groupScore, learnNight, newPair, newProfile, personalized, snapshotProfiles } from '../model.js';
import { shortlist, replenish, languageBonus } from '../retrieval.js';

const repeat = 5;
const cumulative = [0.4, 0.65, 0.8, 0.9, 1];
const policies = ['first', 'frozen', 'diverse', 'explore'];
const mean = values => values.reduce((sum, x) => sum + x, 0) / values.length;
const liked = row => Number(Math.min(...row.ratings) >= 4);

export function scoreRows(night, history, filters) {
  return night.map(({ movie, scores, ratings }) => {
    const individual = scores.map((value, j) => personalized(movie, value, history.individual[j]));
    const base = groupScore(movie, ...individual, modelInfo.neuralWeights);
    return { movie, individual, ratings, base, languageBonus: languageBonus(movie, filters),
      satisfaction: adjust(movie, false, base, history.pair.weights) };
  });
}

export function replay(nights, ranks, policy, { refill = false, filters = [], clocks, observe } = {}) {
  const people = [newProfile(), newProfile()];
  const pair = newPair();
  const reserve = [];
  return nights.map((fresh, i) => {
    const night = refill ? replenish(fresh, reserve) : fresh;
    if (night.length < 5) {
      if (refill) reserve.push(...night);
      return null;
    }
    const completedAt = clocks?.[i] ?? night.at(-1).time;
    const history = snapshotProfiles(people, pair, completedAt);
    const rows = scoreRows(night, history, filters);
    const picks = shortlist(rows, 5, policy === 'diverse' ? 'diverse' : 'explore');
    observe?.(history, picks, i);
    const rank = policy === 'first' ? 0 : ranks[i];
    if (refill) {
      const shown = new Set(picks.map(p => p.movie));
      reserve.push(...night.filter(r => !shown.has(r.movie)));
    }
    const choice = picks[rank];
    // Count only selections where the novelty bonus changed the actual title.
    const exploratory = policy === 'explore' && rank === 4 &&
      choice.movie !== shortlist(rows, 5, 'diverse')[4].movie;
    const result = { added: night.length - fresh.length, chosen: liked(choice), top: liked(picks[0]), p5: mean(picks.map(liked)),
      exploratory: Number(exploratory), exploratoryHit: Number(exploratory) * liked(choice) };
    if (policy !== 'frozen') {
      learnNight(people, pair, choice.movie, { ...choice, completedAt, mutual: false });
      if (observe && i === nights.length - 1) observe(snapshotProfiles(people, pair, completedAt), null, i+1);
    }
    return result;
  });
}

export function interval(values) {
  const gain = mean(values);
  const radius = 1.96 * Math.sqrt(mean(values.map(x => (x - gain) ** 2)) / (values.length - 1));
  return { gain, low: gain - radius, high: gain + radius };
}

export function compareChoices(pairs) {
  let seed = 731;
  const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const results = [];
  for (const { a, b, pool } of pairs) {
    const time = movie => Math.max(a.times.get(movie), b.times.get(movie));
    const ordered = [...pool].sort((x,y) => time(x) - time(y) || x.movieLensId - y.movieLensId)
      .slice(0, 300).map(movie => ({
        movie, time: time(movie) * 1000, scores: [a.neural.predict(movie), b.neural.predict(movie)],
        ratings: [a.later.get(movie), b.later.get(movie)]
      }));
    const nights = Array.from({length: 30}, (_, i) => ordered.slice(i * 10, i * 10 + 10));
    const offsets = nights.map(random);
    const first = replay(nights, [], 'first');
    const trials = [];
    for (let run = 0; run < repeat; run++) {
      const ranks = offsets.map(offset => cumulative.findIndex(bound => (offset + run / repeat) % 1 < bound));
      const trial = { first };
      for (const policy of policies.slice(1)) trial[policy] = replay(nights, ranks, policy);
      assert.equal(trial.explore[0].chosen, trial.frozen[0].chosen);
      assert.equal(trial.explore[0].top, first[0].top);
      trials.push(trial);
    }
    results.push(trials);
  }
  function summarize(start, end) {
    const report = { start, end };
    const series = {};
    for (const policy of policies) {
      series[policy] = {};
      report[policy] = {};
      for (const metric of ['chosen','top','p5','exploratory','exploratoryHit']) {
        const values = results.map(trials => mean(trials.map(trial =>
          mean(trial[policy].slice(start - 1, end).map(row => row[metric])))));
        series[policy][metric] = values;
        report[policy][metric] = mean(values);
      }
    }
    for (const other of ['first','diverse','frozen']) {
      report['against_' + other] = {};
      for (const metric of ['chosen','top','p5']) {
        report['against_' + other][metric] = interval(series.explore[metric].map((v,i) => v - series[other][metric][i]));
      }
    }
    return report;
  }
  const windows = [[2,10],[11,20],[21,30],[2,30]].map(range => summarize(...range));
  const trend = interval(results.map(trials => mean(trials.map(({explore, frozen}) => {
    const difference = explore.map((row,i) => row.chosen - frozen[i].chosen);
    return mean(difference.slice(20)) - mean(difference.slice(1,10));
  }))));
  const report = { pairs: pairs.length, repeat, cumulative, windows, trend };
  writeFileSync('data/choice-results.json', JSON.stringify(report, null, 2));
  console.table(windows.map(row => ({ start: row.start, end: row.end, first: row.first.top,
    frozen: row.frozen.chosen, diverse: row.diverse.chosen, ...row.explore })));
  console.log(windows.at(-1), trend);
}
