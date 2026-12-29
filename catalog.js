import { readFileSync } from 'node:fs';

// Keep the original film IDs and rich details for existing rooms.
const curatedMovies = [
  ['interstellar','Interstellar',2014,169,'Christopher Nolan',['Sci-fi','Adventure','Drama'],['emotional','thoughtful','epic'],0,'gEU2QniE6E77NI6lCU6MxlNBvIx.jpg','A former pilot sets out beyond the stars to find a future for humanity, while his family waits for him back on Earth.'],
  ['grand-budapest','The Grand Budapest Hotel',2014,99,'Wes Anderson',['Comedy','Adventure','Drama'],['quirky','light','stylish'],1,'eWdyYQreja6JGCzqHWXpWHDrrPo.jpg','A legendary hotel concierge and his young protégé become entangled in a stolen painting, an unexpected inheritance, and a whirlwind of misadventures.'],
  ['knives-out','Knives Out',2019,130,'Rian Johnson',['Mystery','Comedy','Crime'],['twisty','quirky','light'],2,'pThyQovXQrw2m0s9x82twj48Jq4.jpg','A detective arrives at the mansion of a celebrated novelist and discovers that nearly every member of the family has a motive.'],
  ['arrival','Arrival',2016,116,'Denis Villeneuve',['Sci-fi','Drama','Mystery'],['thoughtful','emotional','twisty'],3,'x2FJsf1ElAgr63Y3PNPtJrcmpoe.jpg','When mysterious vessels appear around the world, a linguist must find a way to communicate with their visitors before fear turns into conflict.'],
  ['la-la-land','La La Land',2016,128,'Damien Chazelle',['Romance','Music','Drama'],['emotional','feel-good','stylish'],4,'uDO8zWDhfWwoFdKS4fzkUJt0Rf0.jpg','An aspiring actress and a jazz musician fall in love as they chase their dreams through Los Angeles.'],
  ['spider-verse','Spider-Man: Into the Spider-Verse',2018,117,'Bob Persichetti, Peter Ramsey, Rodney Rothman',['Animation','Action','Adventure'],['feel-good','exciting','stylish'],5,'iiZZdoQBEYBv6id8su7ImL0oCbD.jpg','Brooklyn teenager Miles Morales gains extraordinary powers and meets a colorful collection of heroes from other dimensions.'],
  ['lost-in-translation','Lost in Translation',2003,102,'Sofia Coppola',['Drama','Romance'],['thoughtful','emotional','quiet'],6,'4KOuDmmx3hMHfn4oswNAeJV3KBO.jpg','Two strangers in Tokyo form an unlikely connection, sharing fleeting moments of warmth in a city that feels far from home.'],
  ['mad-max','Mad Max: Fury Road',2015,120,'George Miller',['Action','Adventure','Sci-fi'],['exciting','epic','intense'],7,'8tZYtuWezp8JbcsvHYO0O46tFbo.jpg','A lone wanderer and a rebel commander race across a scorched wasteland with a tyrant’s army in pursuit.'],
  ['blade-runner','Blade Runner 2049',2017,164,'Denis Villeneuve',['Sci-fi','Mystery','Drama'],['thoughtful','stylish','dark'],8,'gajva2L0rPYkEWjzgFlBXCAVBE5.jpg','A young officer uncovers a buried secret in a futuristic city and seeks a former detective who has been missing for decades.'],
  ['get-out','Get Out',2017,104,'Jordan Peele',['Horror','Thriller','Mystery'],['intense','twisty','dark'],9,'tFXcEccSQMf3lfhfXKSU9iRBpa3.jpg','A photographer visits his girlfriend’s family estate and begins to suspect something sinister beneath their warm welcome.'],
  ['call-me','Call Me by Your Name',2017,132,'Luca Guadagnino',['Romance','Drama'],['emotional','quiet','thoughtful'],10,'gXiEOnuVifGqtk60Ylra7X69cS2.jpg','During a summer in northern Italy, a teenager develops a life-changing bond with a visiting graduate student.'],
  ['life-of-pi','Life of Pi',2012,127,'Ang Lee',['Adventure','Drama','Fantasy'],['epic','thoughtful','emotional'],11,'mYDKm9HxImm8PRru3KbkHAe1cmk.jpg','A young survivor of a shipwreck shares a lifeboat with a Bengal tiger on an extraordinary journey across the ocean.'],
  ['the-martian','The Martian',2015,144,'Ridley Scott',['Sci-fi','Adventure','Drama'],['feel-good','exciting','thoughtful'],0,'5BHuvQ6p9kfc091Z8RiFNhCwL4b.jpg','An astronaut stranded on Mars uses ingenuity and optimism to survive while a team on Earth tries to bring him home.'],
  ['amélie','Amélie',2001,122,'Jean-Pierre Jeunet',['Comedy','Romance'],['quirky','feel-good','stylish'],1,'nS2gM7l0wUFl3NafnPpQTqlsIpk.jpg','A shy Parisian decides to secretly improve the lives of strangers and discovers she might need a little courage of her own.'],
  ['prestige','The Prestige',2006,130,'Christopher Nolan',['Drama','Mystery','Thriller'],['twisty','intense','thoughtful'],2,'bdN3gXuIZYaJP7ftKK2sU0nPtEA.jpg','Two rival magicians become consumed by their competition, trying to pull off a trick that will leave the other behind forever.'],
  ['her','Her',2013,126,'Spike Jonze',['Romance','Drama','Sci-fi'],['quiet','thoughtful','emotional'],6,'eCOtqtfvn7R9kQK8q8CA3DS3E9F.jpg','A lonely writer develops an unexpected bond with an intelligent operating system that begins to change his perspective on love.'],
  ['whiplash','Whiplash',2014,107,'Damien Chazelle',['Drama','Music'],['intense','emotional','exciting'],4,'7fn624j5lj3xTme2SgiLCeuedmO.jpg','An ambitious young drummer enters a grueling conservatory program under an instructor who pushes him to breaking point.'],
  ['ratatouille','Ratatouille',2007,111,'Brad Bird',['Animation','Comedy','Adventure'],['feel-good','quirky','light'],5,'t3vaWRPSf6WjDSamIkKDs1iQWna.jpg','A rat with remarkable cooking talent forms a secret partnership with a young kitchen worker in a Paris restaurant.'],
  ['before-sunrise','Before Sunrise',1995,101,'Richard Linklater',['Romance','Drama'],['quiet','thoughtful','emotional'],10,'kf1Jb1c2JAOqjuzA3HMi2dWuL1y.jpg','Two young travelers meet on a train and spend a single night wandering through Vienna, getting to know one another.'],
  ['dune','Dune',2021,155,'Denis Villeneuve',['Sci-fi','Adventure','Action'],['epic','intense','stylish'],7,'d5NXSklXo0qyIYkgV94XAgMIckC.jpg','A young heir travels to a desert planet whose priceless resource sparks a struggle between powerful families.'],
  ['ex-machina','Ex Machina',2015,108,'Alex Garland',['Sci-fi','Thriller','Drama'],['thoughtful','twisty','dark'],8,'btbRB7BrD887j5NrvjxceRDmaot.jpg','A programmer visits the isolated home of a tech CEO to assess an extraordinarily lifelike artificial intelligence.'],
  ['quiet-place','A Quiet Place',2018,90,'John Krasinski',['Horror','Thriller','Sci-fi'],['intense','dark','emotional'],9,'nAU74GmpUk7t5iklEp3bufwDq4n.jpg','A family tries to survive in silence in a world where even the smallest sound can attract deadly creatures.'],
  ['palm-springs','Palm Springs',2020,90,'Max Barbakow',['Comedy','Romance','Sci-fi'],['quirky','light','feel-good'],1,'yf5IuMW6GHghu39kxA0oFx7Bxmj.jpg','Two wedding guests find themselves stuck reliving the same celebration and begin to make sense of eternity together.'],
  ['shape-of-water','The Shape of Water',2017,123,'Guillermo del Toro',['Fantasy','Romance','Drama'],['emotional','stylish','thoughtful'],11,'9zfwPffUXpBrEP26yp0q1ckXDcj.jpg','A lonely cleaner at a secret laboratory discovers a captive aquatic creature and forms a remarkable connection with him.'],
  ['parasite','Parasite',2019,132,'Bong Joon-ho',['Thriller','Drama','Comedy'],['twisty','dark','intense'],2,'7IiTTgloJzvGI1TAYymCfbfl3vT.jpg','An unemployed family gradually finds work in a wealthy household, setting in motion a dangerous collision between two worlds.'],
  ['eternal-sunshine','Eternal Sunshine of the Spotless Mind',2004,108,'Michel Gondry',['Romance','Drama','Sci-fi'],['emotional','thoughtful','twisty'],3,'5MwkWH9tYHv3mV9OdYTMR5qreIz.jpg','After a painful breakup, a man revisits the memories of his relationship during an experimental procedure to erase them.'],
  ['howls','Howl’s Moving Castle',2004,119,'Hayao Miyazaki',['Animation','Fantasy','Adventure'],['quirky','feel-good','emotional'],5,'TkTPELv4kC3u1lkloush8skOjE.jpg','A young hatmaker transforms into an elderly woman and finds shelter in the magical walking castle of a mysterious wizard.'],
  ['chef','Chef',2014,114,'Jon Favreau',['Comedy','Drama'],['feel-good','light','quiet'],10,'hgzNgA3wWWP7FhKTdxY5HXK5qd.jpg','A chef leaves his prestigious restaurant job and hits the road with a food truck, his son, and his closest friend.'],
  ['inception','Inception',2010,148,'Christopher Nolan',['Sci-fi','Action','Thriller'],['twisty','epic','thoughtful'],0,'oYuLEt3zVCKq57qu2F8dT7NIa6f.jpg','A specialist in infiltrating dreams is hired for an almost impossible mission: planting an idea in another person’s mind.'],
  ['little-women','Little Women',2019,135,'Greta Gerwig',['Drama','Romance'],['emotional','feel-good','quiet'],6,'yn5ihODtZ7ofn8pDYfxCmxh8AXI.jpg','Four sisters come of age while navigating art, ambition, family, grief, and the possibilities of love.']
].map(([id,title,year,runtime,director,genres,moods,art,poster,description]) => ({
  id,title,year,runtime,director,genres,moods,art,
  poster: 'https://image.tmdb.org/t/p/w780/' + poster,description
}));

export const deck = curatedMovies.slice(0, 12).map(movie => movie.id);

const dataset = JSON.parse(readFileSync(process.env.MOVIEMATCH_MODEL || new URL('./data/movielens-model.json', import.meta.url), 'utf8'));
const curatedTmdbIds = [157336,120467,546554,329865,313369,324857,153,76341,335984,419430,
  398818,87827,286217,194,1124,152601,244786,2062,76,438631,264660,447332,587792,399055,496243,
  38,4935,212778,27205,331482];
const byTmdb = new Map(dataset.movies.filter(movie => movie.tmdbId).map(movie => [movie.tmdbId, movie]));
const mergedIds = new Set();
export const collaborativeFeatures = new Map();

const normalizeGenre = genre => ({ 'Sci-Fi': 'Sci-fi', Musical: 'Music', "Children's": 'Children' }[genre] || genre);
function artFor(genres) {
  const choices = [['Animation',5],['Horror',9],['Sci-fi',0],['Mystery',2],['Crime',2],['Thriller',8],
    ['Romance',4],['Comedy',1],['Western',7],['Action',7],['Fantasy',11],['Adventure',11],['Drama',6]];
  return choices.find(([genre]) => genres.includes(genre))?.[1] ?? 10;
}
function movieLensMetadata(record) {
  return {
    movieLensId: record.id, imdbId: record.imdbId, tmdbId: record.tmdbId,
    ratingCount: record.ratingCount, ratingMean: record.ratingMean, tags: record.tags
  };
}

export const movies = curatedMovies.map((movie, index) => {
  const tmdbId = curatedTmdbIds[index];
  const record = byTmdb.get(tmdbId);
  if (!record) return { ...movie, tmdbId };
  mergedIds.add(record.id);
  collaborativeFeatures.set(movie.id, record);
  return { ...movie, ...movieLensMetadata(record) };
});

for (const record of dataset.movies) {
  if (mergedIds.has(record.id)) continue;
  const id = 'ml-' + record.id;
  const genres = record.genres.map(normalizeGenre);
  movies.push({
    id, title: record.title, year: record.year, genres,
    moods: [], runtime: null, director: null, description: null, poster: null,
    art: artFor(genres), ...movieLensMetadata(record)
  });
  collaborativeFeatures.set(id, record);
}

const metadata = JSON.parse(readFileSync(new URL('./data/languages.json', import.meta.url)));
const indianFilms = JSON.parse(readFileSync(new URL('./data/indian-films.json', import.meta.url)));
for (const [id, [title, year, genres, poster, runtime]] of Object.entries(indianFilms)) {
  movies.push({ id: 'tmdb-' + id, tmdbId: Number(id), title, year, genres, runtime,
    moods: [], art: artFor(genres), poster: poster ? 'https://image.tmdb.org/t/p/w780' + poster : null });
}

const posters = JSON.parse(readFileSync(new URL('./data/poster-ids.json', import.meta.url)));
const posterFor = id => 'https://images.metahub.space/poster/medium/'+id+'/img';
for (const movie of movies) {
  // MovieLens 6776 has a conflicting IMDb link. Match Lagaan by TMDB ID.
  if (movie.tmdbId === 19666) {
    movie.poster = 'https://image.tmdb.org/t/p/w500/yNX9lFRAFeNLNRIXdqZK9gYrYKa.jpg';
    continue;
  }
  const id = movie.tmdbId === 66344 ? 'tt0422908' : posters[movie.movieLensId];
  if (id && !movie.poster) movie.poster = posterFor(id);
}
// Keep historical experiments on their original catalogue.
if (!process.env.MOVIEMATCH_MODEL || process.env.MM_COVERAGE) {
  const known = new Set(movies.map(m=>m.tmdbId).filter(Boolean));
  for (const film of JSON.parse(readFileSync(new URL('./data/releases.json', import.meta.url)))) {
    if (known.has(film.tmdbId)) continue;
    const genres = film.genres.map(normalizeGenre);
    movies.push({...film,genres,moods:[],art:artFor(genres),poster:posterFor(film.id)});
    if (film.tmdbId) known.add(film.tmdbId);
  }
  const countries = {hi:'IN',ta:'IN',te:'IN',ml:'IN',bn:'IN',ko:'KR',ja:'JP',mr:'IN',kn:'IN',gu:'IN',pa:'IN'};
  const titles = new Set(movies.map(m=>m.title.toLowerCase()+'|'+m.year));
  for(const [tmdbId,title,year,lang,raw,path,runtime] of JSON.parse(readFileSync(new URL('./data/world-films.json',import.meta.url)))){
    const key=title.toLowerCase()+'|'+year;
    if(known.has(tmdbId) || titles.has(key)) continue;
    known.add(tmdbId);
    titles.add(key);
    const genres=raw.map(normalizeGenre);
    metadata[tmdbId]=[lang,countries[lang]?[countries[lang]]:[]];
    movies.push({id:'tmdb-'+tmdbId,tmdbId,title,year,genres,runtime,moods:[],art:artFor(genres),
      poster:'https://image.tmdb.org/t/p/w500'+path});
  }
}

// The audit reads original sources so it can be repeated after catalog refreshes.
if (!process.env.MM_POSTER_AUDIT) {
  const sources = JSON.parse(readFileSync(new URL('./data/poster-sources.json', import.meta.url)));
  const expand = value => value.startsWith('/') ? 'https://image.tmdb.org/t/p/w500' + value :
    value.startsWith('tt') ? posterFor(value) : value;
  for (const movie of movies) {
    const entry = sources[movie.id];
    if (!entry) continue;
    const [poster, ...backups] = entry.map(expand);
    movie.poster = poster || null;
    if (backups.length) movie.posterBackups = backups;
  }
}

if(process.env.MM_COVERAGE){
  const ids=JSON.parse(readFileSync(new URL('./data/expanded-ids.json',import.meta.url)));
  for(const m of movies) if(ids[m.id]) m.movieLensId=ids[m.id];
}
export const languages = {
  mr:'Marathi',pa:'Punjabi',kn:'Kannada',gu:'Gujarati',ur:'Urdu',
  en: 'English', hi: 'Hindi', ta: 'Tamil', te: 'Telugu', ml: 'Malayalam', bn: 'Bengali',
  ko: 'Korean', ja: 'Japanese', es: 'Spanish', fr: 'French', de: 'German', it: 'Italian',
  zh: 'Mandarin', cn: 'Cantonese', ru: 'Russian', pt: 'Portuguese', sv: 'Swedish', da: 'Danish'
};
const industries = [
  ['Kannada cinema','IN','kn'],['Marathi cinema','IN','mr'],['Punjabi cinema','IN','pa'],['Gujarati cinema','IN','gu'],
  ['Hollywood', 'US', 'en'], ['Bollywood', 'IN', 'hi'], ['Kollywood', 'IN', 'ta'],
  ['Tollywood', 'IN', 'te'], ['Malayalam cinema', 'IN', 'ml'], ['Bengali cinema', 'IN', 'bn'],
  ['Korean cinema', 'KR', 'ko'], ['Japanese cinema', 'JP', 'ja']
];
export const cinemas = industries.map(([name]) => name);
for (const movie of movies) {
  const [language, countries] = metadata[movie.tmdbId] || [null, []];
  movie.language = language;
  movie.cinema = industries.find(([,country,code]) => language === code && countries.includes(country))?.[0] || null;
}

export function accepts(movie, filters) {
  return (filters?.languageMode === 'preferred' || !filters?.languages?.length || filters.languages.includes(movie.language))
    && (!filters?.cinemas?.length || filters.cinemas.includes(movie.cinema));
}

export const modelInfo = {
  source: dataset.source, ratingCount: dataset.ratingCount, userCount: dataset.userCount,
  movieCount: dataset.movieCount, catalogCount: movies.length, dimensions: dataset.dimensions,
  neuralWeights: dataset.neuralWeights, neuralFraction: dataset.neuralFraction,
  groupWeights: dataset.groupWeights, metrics: dataset.metrics
};

// Give each new room a varied, shared deck. New titles are drawn from films
// with enough community ratings to provide useful collaborative features.
const popularMovies = movies.filter(movie => movie.ratingCount >= 30 && movie.year >= 1980);
const deckGenres = ['Sci-fi','Comedy','Mystery','Drama','Romance','Animation','Thriller','Action','Fantasy','Horror','Adventure','Crime'];
export function createDeck() {
  const selected = [];
  for (const [index, genre] of deckGenres.entries()) {
    const pool = index % 3 === 0 ? curatedMovies : popularMovies.filter(movie => movie.id.startsWith('ml-'));
    let candidates = pool.filter(movie => movie.genres.includes(genre) && !selected.includes(movie.id));
    if (!candidates.length) candidates = popularMovies.filter(movie => !selected.includes(movie.id));
    const movie = candidates[Math.floor(Math.random() * candidates.length)];
    selected.push(movie.id);
  }
  return selected;
}
