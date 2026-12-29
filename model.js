import { retrieve, shortlist, languageBonus } from './retrieval.js';
import { existsSync, readFileSync } from 'node:fs';
import { movies, collaborativeFeatures, modelInfo } from './catalog.js';

const contentWeight = Number(process.env.MOVIEMATCH_CONTENT ?? 2);
const content = contentWeight ? JSON.parse(readFileSync(new URL(process.env.MOVIEMATCH_CONTENT_PATH || './data/content.json', import.meta.url))) : null;

function contentProfile(votes) {
  const taste = new Map();
  for (const [id, vote] of Object.entries(votes)) {
    if (vote === 'watched') continue;
    const movie = collaborativeFeatures.get(id);
    const vector = content[movie?.id];
    if (!vector) continue;
    const residual = Number(vote === 'like') - sigmoid(neural.items[movie.id]?.bias ?? 0);
    for (const [term, weight] of Object.entries(vector)) {
      taste.set(term, (taste.get(term) || 0) + weight * residual);
    }
  }
  const norm = Math.sqrt([...taste.values()].reduce((sum, value) => sum + value ** 2, 0));
  return movie => {
    if (!norm) return 0;
    const vector = content[movie.movieLensId] || {};
    let similarity = 0;
    for (const term of Object.keys(vector)) similarity += vector[term] * (taste.get(term) || 0);
    return similarity / norm;
  };
}

const neuralPath = new URL(process.env.MOVIEMATCH_NEURAL || './data/neural-v2.json', import.meta.url);
const neural = existsSync(neuralPath) ? JSON.parse(readFileSync(neuralPath)) : null;
if(['original','after'].includes(process.env.MM_COVERAGE)){
  const extra=JSON.parse(readFileSync(new URL('./data/expanded-neural.json',import.meta.url)));
  Object.assign(neural.items,extra.items);
}
const neuralIds=new Map(movies.map(m=>[m.id,m.movieLensId]));

export const neuralRatings = neural?.used || 0;

export function community(movie) {
  const item = neural.items[movie.movieLensId];
  return item ? sigmoid(item.bias) : 0.5;
}

export function neuralProfile(votes, fallback, fraction = 1) {
  if (!neural) throw Error('Run npm run train:neural first.');
  const affinity = content && contentProfile(votes);
  const hidden = new Float64Array(neural.width);
  let used = 0;
  for (const [id, vote] of Object.entries(votes)) {
    if (vote === 'watched') continue;
    const item = neural.items[neuralIds.get(id)];
    if (!item) continue;
    used++;
    const embedding = vote === 'like' ? item.input : item.pass;
    if (embedding) embedding.forEach((value, j) => { hidden[j] += value; });
    else item.input.forEach((value, j) => { hidden[j] -= value; });
  }
  if (!used) return fallback;
  const user = hidden.map(value => Math.tanh(value / Math.sqrt(used)));
  return {
    favorites: fallback.favorites,
    predict(movie) {
      const item = neural.items[movie.movieLensId];
      if (!item) return fallback.predict(movie);
      const probability = sigmoid(item.bias + dot(item.output, user) + (affinity ? contentWeight * affinity(movie) : 0));
      return fraction * probability + (1 - fraction) * fallback.predict(movie);
    }
  };
}

const features = [...new Set(movies.flatMap(movie => [...movie.genres, ...movie.moods]))];
const ratedMovies = [...collaborativeFeatures.values()].filter(movie => movie.ratingCount >= 15);
const factorScales = Array.from({ length: modelInfo.dimensions }, (_, index) =>
  Math.max(0.05, Math.sqrt(ratedMovies.reduce((sum, movie) => sum + movie.factors[index] ** 2, 0) / ratedMovies.length)));

function vector(movie) {
  const collaborative = collaborativeFeatures.get(movie.id);
  const reliability = collaborative ? Math.sqrt(collaborative.ratingCount / (collaborative.ratingCount + 15)) : 0;
  const factors = factorScales.map((scale, index) => collaborative
    ? Math.tanh(collaborative.factors[index] / scale) * reliability * 0.8 : 0);
  const year = movie.year ? Math.max(-2, Math.min(2, (movie.year - 2005) / 25)) : 0;
  const runtime = movie.runtime ? (movie.runtime - 115) / 60 : 0;
  return [1, ...features.map(feature => Number(movie.genres.includes(feature) || movie.moods.includes(feature))),
    year, runtime, ...factors];
}
const vectors = new Map(movies.map(movie => [movie.id, vector(movie)]));
const sigmoid = value => 1 / (1 + Math.exp(-value));
const dot = (a, b) => a.reduce((sum, value, index) => sum + value * b[index], 0);
function prior(movieId) {
  const item = collaborativeFeatures.get(movieId);
  if (!item) return 0;
  return item.bias * 2.5 + 0.45 * Math.log((item.ratingCount + 10) / 50);
}

// Fit a new player's swipe profile over both content features and pretrained
// collaborative movie embeddings. The learned MovieLens item bias supplies
// a modest rating prior while regularization limits overfitting to 12 swipes.
export const genres = [...new Set(movies.flatMap(movie => movie.genres))].filter(name => name !== 'IMAX').sort();

export function personalDeck(shared, preferences) {
  if (!preferences.length) return shared;
  const common = shared.slice(0, 6);
  const candidates = movies.filter(movie => movie.ratingCount >= 15 && !common.includes(movie.id));
  function similarity(movie) {
    const overlap = movie.genres.filter(genre => preferences.includes(genre)).length;
    return overlap / Math.sqrt(preferences.length * Math.max(1, movie.genres.length));
  }
  candidates.sort((a, b) => similarity(b) - similarity(a) || b.ratingCount - a.ratingCount);
  // Interleave personal discoveries with common cards for direct matches.
  return common.flatMap((id, index) => [candidates[index].id, id]);
}

export function train(votes, preferences = [], personalization = 0.5) {
  const samples = Object.entries(votes).filter(([id, vote]) => vote !== 'watched' && vectors.has(id))
    .map(([id, vote]) => ({ x: vectors.get(id), y: Number(vote === 'like'), offset: prior(id) }));
  const weights = Array(features.length + 3 + modelInfo.dimensions).fill(0);
  for (const genre of preferences) {
    const index = features.indexOf(genre);
    if (index >= 0) weights[index + 1] = 0.4;
  }
  const initial = weights.slice();
  for (let iteration = 0; iteration < 180 && samples.length; iteration++) {
    const gradient = weights.map((weight, index) => (weight - initial[index]) * (index === 0 ? 0.5 : 2));
    for (const { x, y, offset } of samples) {
      const error = sigmoid(dot(weights, x) + offset) - y;
      x.forEach((value, index) => { gradient[index] += error * value; });
    }
    weights.forEach((_, index) => { weights[index] -= 0.16 * gradient[index] / samples.length; });
  }
  return {
    // Twelve binary observations give noisy estimates. Shrink the learned
    // adjustment towards the MovieLens prior at inference.
    predict: movie => sigmoid(personalization * dot(weights, vectors.get(movie.id)) + prior(movie.id)),
    favorites: features.map((feature, index) => ({ feature, weight: weights[index + 1] }))
      .filter(item => item.weight > 0.05).sort((a, b) => b.weight - a.weight).slice(0, 4)
      .map(item => item.feature)
  };
}

const discovery = movies.filter(movie => movie.ratingCount >= 30 && movie.genres.length);

export function nextDiscovery(votes, preferences, reserved, pool = discovery) {
  const profile = train(votes, preferences);
  const blocked = new Set([...Object.keys(votes), ...reserved]);
  const seen = Object.keys(votes).filter(id => votes[id] !== 'watched').map(id => vectors.get(id));
  let best;
  let highest = -Infinity;
  for (const movie of pool) {
    if (blocked.has(movie.id)) continue;
    const probability = profile.predict(movie);
    const vector = vectors.get(movie.id);
    // Prefer uncertain, informative cards while retaining some likely likes.
    const novelty = vector.slice(1, features.length + 1).reduce((sum, value, i) =>
      sum + value / (1 + seen.filter(row => row[i + 1]).length), 0);
    const utility = 4 * probability * (1 - probability) + 0.4 * probability
      + 0.12 * novelty / Math.max(1, movie.genres.length);
    if (utility > highest) {
      highest = utility;
      best = movie;
    }
  }
  return best;
}

export function groupFeatures(movie, left, right) {
  const item = collaborativeFeatures.get(movie.id);
  const count = item?.ratingCount || 0;
  const mean = item?.ratingMean ?? 3.5;
  return [1, left + right - 1, Math.abs(left - right), left * right,
    item?.bias || 0, Math.log1p(count) - 4, (mean - 3.5) * count / (count + 20)];
}

export function groupScore(movie, left, right, weights) {
  const base = Math.sqrt(left * right);
  return sigmoid(Math.log(base / (1 - base)) + dot(groupFeatures(movie, left, right), weights));
}

// Regularized logistic calibration over completed, locally observed movie nights.
// Keep direct matches separate because a mutual swipe is not a prediction.
function feedbackTerms(movie, mutual) {
  const kind = mutual ? 'match' : 'prediction';
  return [kind, ...movie.genres.map(genre => kind + '/' + genre)];
}

export function adjust(movie, mutual, base, weights) {
  const offset = feedbackTerms(movie, mutual).reduce((sum, key) => sum + (weights[key] || 0), 0);
  if (!offset) return base;
  const bounded = Math.min(0.99, Math.max(0.01, base));
  return sigmoid(Math.log(bounded / (1 - bounded)) + offset);
}

export function updateFeedback(weights, movie, mutual, base, ratings) {
  const target = ratings.length > 2 ? ratings.filter(r => r >= 4).length / ratings.length : Number(Math.min(...ratings) >= 4);
  const error = target - adjust(movie, mutual, base, weights);
  const terms = feedbackTerms(movie, mutual);
  for (const key of terms) weights[key] = 0.98 * (weights[key] || 0) + 0.25 * error / terms.length;
}

export function fitFeedback(rooms) {
  const weights = {};
  const lookup = new Map(movies.map(movie => [movie.id, movie]));
  for (const room of [...rooms].filter(room => room.feedback?.completedAt)
    .sort((a, b) => a.feedback.completedAt - b.feedback.completedAt)) {
    const { mutual, base, ratings } = room.feedback;
    const movie = lookup.get(room.selected);
    if (!movie) continue;
    updateFeedback(weights, movie, mutual, base, ratings);
  }
  return weights;
}

// Event-sourced profiles. One gradient step per completed movie night.
export function newProfile(memberId) {
  return { memberId, embedding: Array(neural.width).fill(0), intercept: 0, count: 0, time: null };
}

export function newPair() {
  return { weights: {}, likes: {}, count: 0, time: null };
}

function decay(profile, time) {
  const elapsed = profile.time === null ? 0 : Math.max(0, time - profile.time);
  return 2 ** (-elapsed / (90 * 86400000));
}

export function snapshotProfiles(people, pair, time) {
  const individual = people.map(profile => {
    const factor = decay(profile, time);
    return { ...profile, intercept: profile.intercept * factor,
      embedding: profile.embedding.map(value => value * factor), time };
  });
  const weights = {};
  for (const [key, value] of Object.entries(pair.weights)) weights[key] = value * decay(pair, time);
  return { individual, pair: { ...pair, likes:{...pair.likes}, weights, time } };
}

export function personalized(movie, probability, profile) {
  if (!profile?.count) return probability;
  const output = neural.items[movie.movieLensId]?.output;
  const shift = profile.intercept + (output ? dot(output, profile.embedding) : 0);
  return sigmoid(Math.log(probability / (1 - probability)) + shift);
}

// Regularized one-step logit intercept from earlier prediction residuals.
export function calibrate(p,profile) {
  const offset=Math.max(-1.5,Math.min(1.5,(profile.residual || 0)/(3+(profile.information || 0))));
  return offset ? sigmoid(Math.log(p/(1-p))+offset) : p;
}

export function learnNight(people, pair, movie, feedback) {
  const { ratings, individual, completedAt, mutual, base } = feedback;
  const priorState = snapshotProfiles(people, pair, completedAt);
  const output = neural.items[movie.movieLensId]?.output;
  people.forEach((person, i) => {
    const id = person.memberId ?? i;
    pair.likes ??= {};
    pair.likes[id] = (pair.likes[id] || 0) + Number(ratings[i] >= 4);
    const previous = priorState.individual[i];
    const p=feedback.reference?.[i] ?? individual[i];
    person.residual=(person.residual || 0)+Number(ratings[i]>=4)-p;
    person.information=(person.information || 0)+p*(1-p);
    if(movie.movieLensId) person.sequence=[...(person.sequence || []),[movie.movieLensId,Number(ratings[i]>=4)]].slice(-12);
    const error = Number(ratings[i] >= 4) - individual[i];
    person.intercept = previous.intercept + 0.3 * error;
    person.embedding = previous.embedding.map((value, j) => value + 0.25 * error * (output?.[j] || 0));
    person.time = completedAt;
    person.count++;
  });
  pair.weights = priorState.pair.weights;
  updateFeedback(pair.weights, movie, mutual, base, ratings);
  pair.count++;
  pair.time = completedAt;
}

export function recommendations(first, second, seeds = [[], []], candidates = movies, weights = {}, profiles = [], filters = []) {
  const { neuralFraction, neuralWeights } = modelInfo;
  const [a, b] = [first, second].map((votes, i) => {
    const profile = train(votes, seeds[i]);
    return neuralFraction ? neuralProfile(votes, profile, neuralFraction) : profile;
  });
  const eligible = candidates.filter(movie => (!first[movie.id] || first[movie.id] === 'like') && (!second[movie.id] || second[movie.id] === 'like')).map(movie => {
    const mutual = first[movie.id] === 'like' && second[movie.id] === 'like';
    const individual = [personalized(movie, a.predict(movie), profiles[0]), personalized(movie, b.predict(movie), profiles[1])];
    const left = first[movie.id] === 'like' ? 1 : individual[0];
    const right = second[movie.id] === 'like' ? 1 : individual[1];
    return { movie, mutual, predicted: individual, individual: [left, right] };
  });
  const selected = new Set(retrieve(eligible.filter(row => !row.mutual), 8));
  // Include a separate retrieval pass so preferred languages can reach the reranker.
  for (const f of filters) {
    if (f?.languageMode !== 'preferred' || !f.languages.length) continue;
    const preferred = eligible.filter(r => !r.mutual && f.languages.includes(r.movie.language));
    for (const row of retrieve(preferred, 8)) selected.add(row);
  }
  const results = eligible.filter(row => row.mutual || selected.has(row)).map(row => {
    const { movie, mutual, predicted: individual, individual: [left, right] } = row;
    const common = [...movie.genres, ...movie.moods].filter(feature => a.favorites.includes(feature) && b.favorites.includes(feature));
    const base = groupScore(movie, mutual ? individual[0] : left, mutual ? individual[1] : right, neuralWeights || modelInfo.groupWeights);
    const forecast = adjust(movie, mutual, base, weights);
    const satisfaction = mutual ? 1 : forecast;
    return { movie, mutual, forecast, base, satisfaction, languageBonus: languageBonus(movie, filters), predicted: individual, individual: [left, right], score: Math.round(100 * satisfaction),
      reason: mutual ? 'You both swiped right on this one.' : common.length
        ? `Both of your tastes lean toward ${common.join(' and ').toLowerCase()} films.`
        : movie.ratingCount >= 15
          ? 'Recommended using real MovieLens viewing preferences and both of your swipe profiles.'
          : 'A balance of both of your learned movie preferences.' };
  }).sort((x, y) => Number(y.mutual) - Number(x.mutual) || y.satisfaction - x.satisfaction
    || (y.movie.ratingCount || 0) - (x.movie.ratingCount || 0) || x.movie.title.localeCompare(y.movie.title));
  const predictions = shortlist(results.filter(result => !result.mutual), 8, 'explore', true);
  return { matches: results.filter(result => result.mutual), predictions,
    tastes: [a.favorites, b.favorites] };
}
