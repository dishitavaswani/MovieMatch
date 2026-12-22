import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const dataDirectory = fileURLToPath(new URL('../data/', import.meta.url));
const source = path.join(dataDirectory, 'ml-latest-small');
const dimensions = 16;
const epochs = 32;
const regularization = 0.08;

function randomGenerator(seed) {
  return () => {
    seed ^= seed << 13;
    seed ^= seed >>> 17;
    seed ^= seed << 5;
    return (seed >>> 0) / 4294967296;
  };
}

function shuffle(items, random) {
  for (let index = items.length - 1; index > 0; index--) {
    const other = Math.floor(random() * (index + 1));
    [items[index], items[other]] = [items[other], items[index]];
  }
}

// Movie titles and tags can contain commas and escaped quotation marks.
async function readCsv(name) {
  const text = await readFile(path.join(source, name), 'utf8');
  const rows = [];
  let row = [];
  let field = '';
  let quoted = false;
  for (let index = 0; index < text.length; index++) {
    const character = text[index];
    if (character === '"') {
      if (quoted && text[index + 1] === '"') {
        field += '"';
        index++;
      } else quoted = !quoted;
    } else if (!quoted && character === ',') {
      row.push(field);
      field = '';
    } else if (!quoted && character === '\n') {
      row.push(field.replace(/\r$/, ''));
      rows.push(row);
      row = [];
      field = '';
    } else {
      field += character;
    }
  }
  if (row.length || field) rows.push([...row, field.replace(/\r$/, '')]);
  return rows.slice(1);
}

const [movieRows, ratingRows, linkRows, tagRows] = await Promise.all([
  readCsv('movies.csv'), readCsv('ratings.csv'), readCsv('links.csv'), readCsv('tags.csv')
]);
const movieIndex = new Map(movieRows.map(([id], index) => [id, index]));
const pairEvaluation = process.argv.includes('--pairs');
const finalTest = process.argv.includes('--test-pairs');
const trainingUser = id => !pairEvaluation || Number(id) <= 390 || (finalTest && Number(id) > 500);
const trainingRows = ratingRows.filter(([id]) => trainingUser(id));
const users = [...new Set(trainingRows.map(row => row[0]))];
const userIndex = new Map(users.map((id, index) => [id, index]));
const ratings = trainingRows.map(([user, movie, rating]) => ({
  user: userIndex.get(user), movie: movieIndex.get(movie), rating: Number(rating)
}));
const movieCounts = new Uint32Array(movieRows.length);
const movieTotals = new Float64Array(movieRows.length);
const userCounts = new Uint32Array(users.length);
for (const rating of ratings) {
  movieCounts[rating.movie]++;
  movieTotals[rating.movie] += rating.rating;
  userCounts[rating.user]++;
}

// Hold out roughly 10% of ratings, retaining at least one observation for every
// represented user and movie. Validation ratings never enter the evaluation model.
const trainCounts = movieCounts.slice();
const trainUserCounts = userCounts.slice();
shuffle(ratings, randomGenerator(2026));
const training = [];
const validation = [];
for (const rating of ratings) {
  if (validation.length < Math.floor(ratings.length * 0.1)
      && trainCounts[rating.movie] > 1 && trainUserCounts[rating.user] > 1) {
    validation.push(rating);
    trainCounts[rating.movie]--;
    trainUserCounts[rating.user]--;
  } else training.push(rating);
}

// Biased matrix factorization learned by stochastic gradient descent:
// rating = global mean + user bias + movie bias + user/movie factor dot product.
function fit(samples) {
  const random = randomGenerator(82167);
  const mean = samples.reduce((sum, sample) => sum + sample.rating, 0) / samples.length;
  const userBias = new Float64Array(users.length);
  const movieBias = new Float64Array(movieRows.length);
  const userFactors = Float64Array.from({ length: users.length * dimensions }, () => (random() - 0.5) * 0.15);
  const movieFactors = Float64Array.from({ length: movieRows.length * dimensions }, () => (random() - 0.5) * 0.15);
  const shuffled = [...samples];
  function predict(user, movie) {
    let prediction = mean + userBias[user] + movieBias[movie];
    for (let dimension = 0; dimension < dimensions; dimension++) {
      prediction += userFactors[user * dimensions + dimension] * movieFactors[movie * dimensions + dimension];
    }
    return prediction;
  }
  for (let epoch = 0; epoch < epochs; epoch++) {
    shuffle(shuffled, random);
    const rate = 0.025 / (1 + epoch * 0.035);
    for (const { user, movie, rating } of shuffled) {
      const error = rating - predict(user, movie);
      userBias[user] += rate * (error - regularization * userBias[user]);
      movieBias[movie] += rate * (error - regularization * movieBias[movie]);
      for (let dimension = 0; dimension < dimensions; dimension++) {
        const userPosition = user * dimensions + dimension;
        const moviePosition = movie * dimensions + dimension;
        const userValue = userFactors[userPosition];
        const movieValue = movieFactors[moviePosition];
        userFactors[userPosition] += rate * (error * movieValue - regularization * userValue);
        movieFactors[moviePosition] += rate * (error * userValue - regularization * movieValue);
      }
    }
  }
  return { mean, movieBias, movieFactors, predict };
}

console.log(`Loaded ${ratings.length} ratings, ${users.length} users and ${movieRows.length} movies.`);
const evaluation = fit(training);
const rmse = prediction => Math.sqrt(validation.reduce((sum, rating) => {
  const error = rating.rating - Math.max(0.5, Math.min(5, prediction(rating)));
  return sum + error ** 2;
}, 0) / validation.length);
const round = number => Number(number.toFixed(5));
const metrics = {
  validationRatings: validation.length,
  rmse: round(rmse(rating => evaluation.predict(rating.user, rating.movie))),
  meanBaselineRmse: round(rmse(() => evaluation.mean))
};
console.log('Held-out rating evaluation:', metrics);

// Refit on every rating for the live model after measuring held-out performance.
console.log('Training production movie embeddings on all ratings…');
const model = fit(ratings);
const links = new Map(linkRows.map(([id, imdb, tmdb]) => [id, { imdb, tmdb }]));
const tags = new Map();
for (const [, id, tag] of tagRows) {
  const value = tag.trim().toLowerCase();
  if (!value || value.length > 40) continue;
  if (!tags.has(id)) tags.set(id, new Map());
  const counts = tags.get(id);
  counts.set(value, (counts.get(value) || 0) + 1);
}
function displayTitle(title) {
  return title.replace(/^(.*), (The|A|An)$/i, '$2 $1');
}
const movies = movieRows.map(([id, fullTitle, genres], index) => {
  const match = fullTitle.match(/\s*\((\d{4})\)\s*$/);
  const title = displayTitle(match ? fullTitle.slice(0, match.index) : fullTitle);
  const metadata = links.get(id) || {};
  const movieTags = [...(tags.get(id) || new Map())].sort((a, b) => b[1] - a[1]).slice(0, 4).map(([tag]) => tag);
  return {
    id: Number(id), title, year: match ? Number(match[1]) : null,
    genres: genres === '(no genres listed)' ? [] : genres.split('|'),
    imdbId: metadata.imdb || null, tmdbId: Number(metadata.tmdb) || null,
    tags: movieTags, ratingCount: movieCounts[index],
    ratingMean: movieCounts[index] ? round(movieTotals[index] / movieCounts[index]) : null,
    bias: round(model.movieBias[index]),
    factors: Array.from(model.movieFactors.slice(index * dimensions, (index + 1) * dimensions), round)
  };
});
const output = {
  source: 'MovieLens latest-small (September 2018)',
  ratingCount: ratings.length, userCount: users.length, movieCount: movies.length,
  dimensions, epochs, metrics, movies
};
// Keep calibration labels out of the features used to fit the group ranker.
const calibrationUser = id => Number(id) > 300 && Number(id) <= 390;
const base = ratings.filter(row => !calibrationUser(users[row.user]));
const baseModel = fit(base);
const counts = new Uint32Array(movies.length);
const totals = new Float64Array(movies.length);
for (const row of base) {
  counts[row.movie]++;
  totals[row.movie] += row.rating;
}
const calibration = { ...output, movies: movies.map((movie, i) => ({
  ...movie, ratingCount: counts[i], ratingMean: counts[i] ? totals[i] / counts[i] : null,
  bias: baseModel.movieBias[i],
  factors: Array.from(baseModel.movieFactors.slice(i * dimensions, (i + 1) * dimensions))
})) };
const { fitGroup } = await import('./evaluate-pairs.js');
output.groupWeights = await fitGroup(calibration, ratingRows.filter(([id]) => calibrationUser(id)));
const fraction = Number(process.argv.find(arg => arg.startsWith('--neural='))?.split('=')[1] ?? 0);
if (fraction) {
  if (!(fraction > 0 && fraction <= 1)) throw Error('Expected neural fraction in (0,1]');
  output.neuralFraction = fraction;
  output.neuralWeights = await fitGroup({ ...calibration, neuralFraction: fraction },
    ratingRows.filter(([id]) => calibrationUser(id)));
}
if (pairEvaluation) {
  const { evaluate } = await import('./evaluate-pairs.js');
  await evaluate(output, ratingRows.filter(([id]) => !trainingUser(id) && (finalTest || Number(id) > 500)));
} else {
  const filename = process.argv.includes('--replay32') ? 'ml-32m/replay-catalog.json' : 'movielens-model.json';
  await writeFile(path.join(dataDirectory, filename), JSON.stringify(output));
  console.log('Saved trained catalog', filename);
}
