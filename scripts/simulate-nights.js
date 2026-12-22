import { modelInfo } from '../catalog.js';
import { adjust, groupScore, updateFeedback, newProfile, newPair, snapshotProfiles, personalized, learnNight } from '../model.js';
import assert from 'node:assert/strict';

const slateSize = 10;

export function replay(pairs, nights, report) {
  const eligible = pairs.filter(pair => pair.pool.length >= nights * slateSize);
  if (!eligible.length) return [];
  const totals = Array.from({ length: nights }, () => ({
    frozenTop1: 0, feedbackTop1: 0, frozenP5: 0, feedbackP5: 0,
    frozenBrier: 0, feedbackBrier: 0, changed: 0, profileTop1: 0, profileP5: 0, profileBrier: 0, frozenOnProfile: 0
  }));
  const differences = [];
  for (const { a, b, pool, liked } of eligible) {
    // Order by when both ratings are available, breaking timestamp ties by ID.
    const time = movie => Math.max(a.times.get(movie), b.times.get(movie));
    const ordered = [...pool].sort((x, y) => time(x) - time(y) || x.movieLensId - y.movieLensId);
    const deltas = [];
    differences.push(deltas);
    const weights = {};
    const people = [newProfile(), newProfile()];
    const pair = newPair();
    for (const [night, sums] of totals.entries()) {
      const start = night * slateSize;
      const timestamp = time(ordered[start + slateSize - 1]) * 1000;
      const history = snapshotProfiles(people, pair, timestamp);
      const candidates = ordered.slice(start, start + slateSize).map(movie => {
        const scores = [a.neural.predict(movie), b.neural.predict(movie)];
        const base = groupScore(movie, ...scores, modelInfo.neuralWeights);
        const individual = scores.map((value, i) => personalized(movie, value, history.individual[i]));
        const updated = groupScore(movie, ...individual, modelInfo.neuralWeights);
        const score = adjust(movie, false, updated, history.pair.weights);
        return { movie, individual, updated, score, base, forecast: adjust(movie, false, base, weights) };
      });
      const rank = key => [...candidates].sort((x, y) => y[key] - x[key]
        || y.movie.ratingCount - x.movie.ratingCount || x.movie.title.localeCompare(y.movie.title));
      const frozen = rank('base');
      const feedback = rank('forecast');
      const pick = feedback[0];
      const outcome = Number(liked(pick.movie));
      const precision = list => list.slice(0, 5).filter(row => liked(row.movie)).length / 5;
      const profile = rank('score');
      const chosen = profile[0];
      const success = Number(liked(chosen.movie));
      deltas.push(success - Number(liked(frozen[0].movie)));
      sums.profileTop1 += success;
      sums.profileP5 += precision(profile);
      sums.profileBrier += (chosen.score - success) ** 2;
      sums.frozenOnProfile += (chosen.base - success) ** 2;
      learnNight(people, pair, chosen.movie, {
        ratings: [a.later.get(chosen.movie), b.later.get(chosen.movie)],
        individual: chosen.individual, completedAt: timestamp, mutual: false, base: chosen.updated
      });
      sums.frozenTop1 += Number(liked(frozen[0].movie));
      sums.feedbackTop1 += outcome;
      sums.frozenP5 += precision(frozen);
      sums.feedbackP5 += precision(feedback);
      sums.changed += Number(pick.movie !== frozen[0].movie);
      // Compare calibration on the same chosen title, then reveal only its ratings.
      sums.frozenBrier += (pick.base - outcome) ** 2;
      sums.feedbackBrier += (pick.forecast - outcome) ** 2;
      updateFeedback(weights, pick.movie, false, pick.base, [a.later.get(pick.movie), b.later.get(pick.movie)]);
    }
  }
  assert.equal(totals[0].profileTop1, totals[0].frozenTop1);
  assert.equal(totals[0].profileP5, totals[0].frozenP5);
  assert.equal(totals[0].changed, 0);
  assert.equal(totals[0].feedbackBrier, totals[0].frozenBrier);
  const average = rows => Object.fromEntries(Object.keys(rows[0]).map(key =>
    [key, +(rows.reduce((sum, row) => sum + row[key], 0) / (eligible.length * rows.length)).toFixed(5)]));
  console.log({ nights, pairs: eligible.length, users: new Set(eligible.flatMap(pair => [pair.a, pair.b])).size });
  const byNight = totals.map((row, i) => ({ night: i + 1, ...average([row]) }));
  if (report) {
    const mean = values => values.reduce((sum, x) => sum + x, 0) / values.length;
    function interval(values) {
      const delta = mean(values);
      const radius = 1.96 * Math.sqrt(mean(values.map(x => (x - delta) ** 2)) / (values.length - 1));
      return [delta - radius, delta + radius];
    }
    const windows = [[2, 10], [11, 20], [21, 30], [2, 30]].map(([first, last]) => ({
      first, last, ...average(totals.slice(first - 1, last)),
      lift95: interval(differences.map(series => mean(series.slice(first - 1, last))))
    }));
    const trend95 = interval(differences.map(series => mean(series.slice(20)) - mean(series.slice(1, 10))));
    report({ pairs: eligible.length, byNight, windows, trend95 });
  } else console.table(byNight);
  console.log('After first night', average(totals.slice(1)));
  return totals;
}

export function simulate(pairs) {
  for (const nights of [5, 10]) replay(pairs, nights);
  return pairs.length;
}
