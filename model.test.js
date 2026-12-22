import { retrieve, shortlist } from './retrieval.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { movies, createDeck, modelInfo, collaborativeFeatures } from './catalog.js';
import { newProfile, newPair, snapshotProfiles, personalized, learnNight, fitFeedback, neuralProfile, train, recommendations, nextDiscovery, groupScore } from './model.js';

test('the model learns a preference from independent swipes', () => {
  const profile = train({ interstellar: 'like', arrival: 'like', 'la-la-land': 'pass', 'call-me': 'pass' });
  const martian = movies.find(movie => movie.id === 'the-martian');
  const sunrise = movies.find(movie => movie.id === 'before-sunrise');
  assert.ok(profile.predict(martian) > profile.predict(sunrise));
  assert.ok(profile.favorites.includes('Sci-fi'));
});

test('recommendations prioritize mutual likes and exclude any explicit passes', () => {
  const first = { interstellar: 'like', arrival: 'like', 'knives-out': 'pass' };
  const second = { interstellar: 'like', arrival: 'pass', 'knives-out': 'like' };
  const result = recommendations(first, second);
  assert.deepEqual(result.matches.map(item => item.movie.id), ['interstellar']);
  assert.equal(result.matches[0].score, 100);
  assert.ok(result.predictions.length > 0);
  assert.ok(result.predictions.every(item => !['arrival', 'knives-out'].includes(item.movie.id)));
  assert.ok(result.predictions.every(item => item.score <= result.predictions[0].score));
});

test('the trained MovieLens catalog uses real rating features without duplicate curated films', () => {
  assert.equal(modelInfo.ratingCount, 100836);
  assert.equal(modelInfo.userCount, 610);
  assert.equal(modelInfo.movieCount, 9742);
  assert.equal(movies.length, modelInfo.catalogCount);
  const interstellar = movies.find(movie => movie.id === 'interstellar');
  assert.equal(movies.filter(movie => movie.tmdbId === interstellar.tmdbId).length, 1);
  assert.equal(collaborativeFeatures.get('interstellar').factors.length, modelInfo.dimensions);
  const toyStory = movies.find(movie => movie.id === 'ml-1');
  assert.equal(toyStory.title, 'Toy Story');
  assert.equal(toyStory.ratingCount, 215);
  assert.ok(modelInfo.metrics.rmse < modelInfo.metrics.meanBaselineRmse);
});

test('a new room includes diverse new titles and personalized predictions use them', () => {
  const deck = createDeck();
  assert.equal(deck.length, 12);
  assert.equal(new Set(deck).size, 12);
  assert.ok(deck.filter(id => id.startsWith('ml-')).length >= 8);
  const movieIndex = new Map(movies.map(movie => [movie.id, movie]));
  assert.ok(deck.every(id => movieIndex.has(id)));
  const first = Object.fromEntries(deck.map((id, index) => [id, index % 2 ? 'like' : 'pass']));
  const second = Object.fromEntries(deck.map((id, index) => [id, index % 3 ? 'like' : 'pass']));
  const results = recommendations(first, second);
  assert.ok(results.predictions.some(result => result.movie.id.startsWith('ml-')));
  assert.ok(results.predictions.every(result => Number.isFinite(result.score)));
});

test('adaptive picks respect reservations and learned scoring is symmetric', () => {
  const votes = { interstellar: 'like', arrival: 'pass' };
  const movie = nextDiscovery(votes, [], ['her'], movies.filter(item =>
    ['interstellar', 'arrival', 'her', 'chef'].includes(item.id)));
  assert.equal(movie.id, 'chef');
  const score = groupScore(movie, 0.8, 0.4, modelInfo.groupWeights);
  assert.ok(score > 0 && score < 1);
  assert.equal(score, groupScore(movie, 0.4, 0.8, modelInfo.groupWeights));
  assert.notEqual(score, Math.sqrt(0.8 * 0.4));
});

test('neural predictions respond to feedback and fall back for missing items', () => {
  const fallback = train({});
  const movie = movies.find(item => item.id === 'arrival');
  const liked = neuralProfile({ interstellar: 'like' }, fallback);
  const passed = neuralProfile({ interstellar: 'pass' }, fallback);
  assert.ok(liked.predict(movie) > passed.predict(movie));
  const newer = movies.find(item => item.id === 'dune');
  assert.equal(liked.predict(newer), fallback.predict(newer));
});

test('watched movies are neutral and excluded from suggestions', () => {
  const votes = { interstellar: 'watched' };
  const arrival = movies.find(movie => movie.id === 'arrival');
  assert.equal(neuralProfile(votes, train(votes)).predict(arrival), train({}).predict(arrival));
  const result = recommendations(votes, {}, [[], []], movies.slice(0, 2));
  assert.deepEqual(result.predictions.map(row => row.movie.id), ['grand-budapest']);
});

test('only completed pairs influence future forecasts', () => {
  const feedback = { base: 0.5, ratings: [5, null], mutual: false };
  const rooms = [{ selected: 'interstellar', feedback }];
  assert.deepEqual(fitFeedback(rooms), {});
  feedback.completedAt = 123;
  feedback.ratings[1] = 4;
  const [arrival] = movies.filter(movie => movie.id === 'arrival');
  const predict = () => recommendations({}, {}, [[], []], [arrival], fitFeedback(rooms)).predictions[0];
  assert.ok(predict().forecast > predict().base);
  feedback.ratings[1] = 2;
  assert.ok(predict().forecast < predict().base);
});

test('opposite ratings update separate embeddings and decay by half after 90 days', () => {
  const people = [newProfile(), newProfile()];
  const pair = newPair();
  const movie = movies.find(item => item.id === 'interstellar');
  learnNight(people, pair, movie, { ratings: [5, 2], individual: [0.5, 0.5],
    completedAt: 1000, mutual: false, base: 0.5 });
  assert.ok(people[0].embedding.some(value => value !== 0));
  assert.ok(personalized(movie, 0.5, people[0]) > 0.5);
  assert.ok(personalized(movie, 0.5, people[1]) < 0.5);
  const later = snapshotProfiles(people, pair, 1000 + 90 * 86400000);
  assert.equal(later.individual[0].intercept, people[0].intercept / 2);
  assert.equal(later.pair.weights.prediction, pair.weights.prediction / 2);
});

test('retrieval merges both preferences and diversification preserves the top pick', () => {
  const rows = movies.slice(0, 20).map((movie, i) => ({
    movie, individual: [i / 20, (19 - i) / 20], satisfaction: 0.9 - i / 100
  }));
  const merged = retrieve(rows, 5);
  assert.equal(merged.length, 16);
  assert.ok(merged.includes(rows[0]) && merged.includes(rows[19]));
  const picks = shortlist(rows, 5);
  assert.equal(picks[0], rows[0]);
  assert.equal(new Set(picks.map(row => row.movie.id)).size, 5);
});

test('preferred languages boost ranking without overriding required filters', async () => {
  const { accepts } = await import('./catalog.js');
  const { languageBonus } = await import('./retrieval.js');
  const soft = { languages: ['hi'], languageMode: 'preferred' };
  const hard = { languages: ['en'], languageMode: 'required' };
  const hindi = { language: 'hi', cinema: 'Bollywood' };
  assert.equal(accepts(hindi, hard), false);
  assert.equal(accepts(hindi, {languages:['en']}), false);
  assert.equal(accepts({language:'en'}, soft), true);
  assert.equal(accepts(hindi, {...soft,cinemas:['Hollywood']}), false);
  const row = (movie, satisfaction) => ({movie, satisfaction, individual:[1,1], languageBonus:languageBonus(movie,[soft])});
  const best = shortlist([row(hindi,.5),row({language:'en'},.51)],1,'explore',true)[0];
  assert.equal(best.movie, hindi);
  assert.equal(best.satisfaction, .5);
});

test('refill preserves fresh candidates, avoids duplicates and consumes reserves', async () => {
  const { replenish } = await import('./retrieval.js');
  const row = id => ({movie:{id}});
  const reserve = [row(1),row(2),row(3)];
  const result = replenish([row(3)],reserve,2);
  assert.deepEqual(result.map(r=>r.movie.id),[3,2]);
  assert.deepEqual(replenish([],reserve,5),[row(1)]);
  assert.equal(reserve.length,0);
});
