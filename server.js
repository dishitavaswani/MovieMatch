import http from 'node:http';
import { groupResults } from './group.js';
import { randomBytes } from 'node:crypto';
import { readFile, writeFile, mkdir, rename } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { networkInterfaces } from 'node:os';
import { movies, deck, createDeck, modelInfo, languages, cinemas, accepts } from './catalog.js';
import { newProfile, newPair, learnNight, snapshotProfiles, recommendations, neuralRatings, genres, personalDeck, nextDiscovery, train } from './model.js';

const root = path.dirname(fileURLToPath(import.meta.url));
const dataDirectory = process.env.MOVIEMATCH_DATA_DIR || path.join(root, '.data');
const dataFile = path.join(dataDirectory, 'rooms.json');
const rooms = new Map();
const drafts = new WeakMap();
const resultCache = new WeakMap();
let migrated = false;
try {
  for (const room of JSON.parse(await readFile(dataFile, 'utf8'))) {
    if (room.feedback?.completedAt && !room.feedback.individual) {
      room.feedback.individual = [0.5, 0.5];
      migrated = true;
    }
    if (!room.deck) {
      const hasVotes = room.players.some(person => Object.keys(person.votes).length);
      room.deck = hasVotes ? [...deck] : createDeck();
      migrated = true;
    }
    for (const person of room.players) {
      if (!person.profileId) {
        person.profileId = randomBytes(24).toString('hex');
        migrated = true;
      }
    }
    // Resume old decks without resetting votes or reopening completed results.
    if (!room.continuous && !room.selected && setupComplete(room) &&
        room.players.some(p=>Object.keys(p.votes).length < room.deck.length)) {
      for(const p of room.players) p.deck ??= [...room.deck];
      room.continuous=true;
      if(room.players.some(p=>Object.keys(p.votes).length===room.deck.length)) checkPrediction(room);
      migrated=true;
    }
    rooms.set(room.code, room);
  }
} catch (error) {
  if (error.code !== 'ENOENT') throw error;
}
let saveQueue = Promise.resolve();
function save() {
  const snapshot = JSON.stringify([...rooms.values()]);
  saveQueue = saveQueue.catch(() => {}).then(async () => {
    await mkdir(dataDirectory, { recursive: true });
    await writeFile(dataFile + '.tmp', snapshot);
    await rename(dataFile + '.tmp', dataFile);
  });
  return saveQueue;
}
if (migrated) await save();
const token = () => randomBytes(24).toString('hex');
const identities = new Map();
const individuals = new Map();
const partnerships = new Map();
const catalog = new Map(movies.map(movie => [movie.id, movie]));

function player(name, previousToken) {
  const person = { name, token: token(), profileId: identities.get(previousToken) || token(), votes: {} };
  identities.set(person.token, person.profileId);
  return person;
}

function profiles(room) {
  const ids = room.players.map(person => person.profileId);
  const key = [...ids].sort().join('/');
  if (!partnerships.has(key)) partnerships.set(key, newPair());
  for (const id of ids) if (!individuals.has(id)) individuals.set(id, newProfile(id));
  return { people: ids.map(id => individuals.get(id)), pair: partnerships.get(key) };
}

function remember(room) {
  const { people, pair } = profiles(room);
  learnNight(people, pair, catalog.get(room.selected), room.feedback);
}

// Completed rooms are the durable event log, replayed exactly once at startup.
for (const room of rooms.values()) {
  for (const person of room.players) identities.set(person.token, person.profileId);
}
for (const room of [...rooms.values()].filter(room => room.feedback?.completedAt && room.feedback.individual)
    .sort((a,b) => a.feedback.completedAt - b.feedback.completedAt)) remember(room);

function freezeProfiles(room) {
  const { people, pair } = profiles(room);
  room.history = snapshotProfiles(people, pair, Date.now());
  room.weights = room.history.pair.weights;
}

const cleanName = (value, fallback) => typeof value === 'string' && value.trim() ? value.trim().slice(0, 24) : fallback;
const mime = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml' };
const send = (response, status, data) => {
  response.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  response.end(JSON.stringify(data));
};
const fail = (status, message) => { throw Object.assign(new Error(message), { status }); };
async function body(request) {
  let raw = '';
  for await (const chunk of request) {
    raw += chunk;
    if (raw.length > 15000) fail(413, 'Request is too large.');
  }
  try { return raw ? JSON.parse(raw) : {}; } catch { fail(400, 'Invalid request.'); }
}
function filteredDeck(pool, choices, partner, filters) {
  const affinity = movie => movie.genres.filter(value => choices.includes(value)).length
    + Number(filters.languageMode === 'preferred' && filters.languages.includes(movie.language));
  const ranked = pool.map(movie => ({ movie, score: affinity(movie) + Math.random() }))
    .sort((a,b) => b.score - a.score).map(row => row.movie.id);
  const allowed = new Set(ranked);
  const shared = (partner.deck || []).filter((id,i) => i % 2 && allowed.has(id));
  const rest = ranked.filter(id => !shared.includes(id));
  return Array.from({ length: 12 }, (_,i) => i % 2 && shared.length ? shared.shift() : rest.shift());
}

// Existing swipes count as setup for rooms created before the questionnaire.
function setupComplete(room) {
  return room.connected && room.conflictCount == null &&
    room.players.every(p => p.filters || Object.keys(p.votes).length);
}

function swipingStarted(room) {
  return room.swipingStarted || room.players.some(p => Object.keys(p.votes).length > 0);
}

function startSwiping(room, pool) {
  room.continuous=true;
  delete room.stop;
  const available=pool.filter(m=>!room.reserve?.includes(m.id));
  const fresh=available.filter(m=>m.released)
    .sort((a,b)=>b.released.localeCompare(a.released)).slice(0,24);
  const buckets=new Map();
  for(const m of available){
    if(!m.language) continue;
    if(!buckets.has(m.language)) buckets.set(m.language,[]);
    buckets.get(m.language).push(m);
  }
  const preferred=room.players.flatMap(p=>p.filters.languages);
  const order=[...new Set([...preferred,'hi','en',...Array.from(buckets.keys())
    .map(lang=>({lang,key:Math.random()})).sort((a,b)=>a.key-b.key).map(x=>x.lang)])]
    .filter(lang=>buckets.has(lang));
  const used=new Set(), genresSeen=new Set();
  function place(slot,movie){
    const id=movie.id;
    used.add(id);
    genresSeen.add(movie.genres[0]);
    for(const p of room.players){
      const old=p.deck.indexOf(id);
      if(old>=0) p.deck[old]=p.deck[slot];
      p.deck[slot]=id;
    }
  }
  // Keep common discovery cards between the adaptive positions.
  if(fresh.length) place(1,fresh[Math.floor(Math.random()*fresh.length)]);
  for(const slot of [0,3,5,7,9,11]){
    const lang=order.shift();
    if(!lang) break;
    let choices=buckets.get(lang).filter(m=>!used.has(m.id));
    if(!choices.length) continue;
    if(lang==='hi' && slot===0){
      const hindi=choices.filter(m=>m.cinema==='Bollywood');
      if(hindi.length) choices=hindi;
    }
    order.push(lang);
    const variety=choices.filter(m=>!genresSeen.has(m.genres[0]) && m.year>=2000);
    const films=variety.length ? variety : choices;
    place(slot,films[Math.floor(Math.random()*films.length)]);
  }
}

function checkPrediction(room, manual=false) {
  const players=room.players;
  if(!room.continuous) return;
  const counts=players.map(p=>Object.keys(p.votes).length);
  // Extend the shared queue as soon as the fastest viewer reaches its end.
  // Other viewers retain their current card and independent vote history.
  const refill=counts.some(n=>n===room.deck.length);
  const enough=counts.every(n=>n>=3);
  const positive=players.every(p=>Object.values(p.votes).includes('like'));
  const complete=counts.every(n=>n===room.deck.length);
  if(!manual && !(enough && positive) && !refill) return;
  const pool=movies.filter(m=>players.every(p=>accepts(m,p.filters)));
  if(refill && !manual){
    const queued=new Set(players.flatMap(p=>p.deck));
    const available=pool.filter(m=>!queued.has(m.id) && !room.reserve?.includes(m.id));
    const ids=[];
    while(available.length && ids.length<8){
      const i=Math.floor(Math.random()*available.length);
      ids.push(available.splice(i,1)[0].id);
    }
    room.deck.push(...ids);
    for(const p of players) p.deck.push(...ids);
    if(!ids.length && complete) room.stop='exhausted';
  }
  if(!manual && !room.stop && !(enough && positive)) return;
  const picks=room.capacity ? groupResults(room,pool) :
    recommendations(players[0].votes,players[1].votes,players.map(p=>p.preferences),pool,room.weights,room.history?.individual,players.map(p=>p.filters));
  const match=room.capacity ? picks[0]?.score>=70 : picks.matches.length || picks.predictions[0]?.score>=70;
  if(manual || (positive && match)) room.stop=manual?'requested':'match';
  if(room.stop) resultCache.set(room,picks);
}

function snapshot(room, index) {
  const current = room.players[index];
  const partner = room.capacity ? {} : room.players[1-index];
  const preview = drafts.get(partner);
  const preferencesReady = setupComplete(room);
  const counts = room.players.map(person => Object.keys(person.votes).length);
  const ready = preferencesReady && (room.continuous ? !!room.stop : counts.every(count => count === room.deck.length));
  if (ready && !resultCache.has(room)) {
    const candidates = movies.filter(movie => room.players.every(person => accepts(movie, person.filters)));
    resultCache.set(room, room.capacity ? groupResults(room,candidates) :
      recommendations(room.players[0].votes, room.players[1].votes, room.players.map(person => person.preferences || []), candidates, room.weights || {}, room.history?.individual, room.players.map(p=>p.filters)));
  }
  return {
    continuous:!!room.continuous, stop:room.stop, nights: room.history?.pair.count || 0,
    personalNights: room.history?.individual[index].count ?? individuals.get(current.profileId)?.count ?? 0,
    code: room.code, index, preferencesReady, deck: preferencesReady ? current.deck || room.deck : [],
    capacity:room.capacity,
    strategy:room.capacity ? room.strategy || 'fair' : undefined,
    groupLikes:room.capacity && room.history ? room.players.map((p,i)=>
      (room.history.pair.likes?.[p.profileId] || 0) + Number(!!room.feedback?.completedAt && room.feedback.ratings[i]>=4)) : undefined,
    members:room.capacity ? room.players.map(p=>({
      confirmed:!!p.filters, filters:drafts.get(p)?.filters || p.filters,
      genres:drafts.get(p)?.genres || p.preferences || []
    })) : undefined,
    filters: current.filters || null,
    canEditPreferences: !!current.filters && !swipingStarted(room),
    reconfirm: !!room.reconfirm,
    draft: drafts.get(current) || null,
    partnerDraft: !!preview,
    partnerBaseline: partner.baseline || null,
    partnerFilters: preview?.filters || partner.filters || null,
    partnerGenres: preview?.genres || partner.preferences || [],
    conflictCount: room.conflictCount ?? null,
    preferences: current.filters || counts[index] ? current.preferences || [] : null,
    favorites: train(current.votes, current.preferences).favorites, total: room.deck.length, counts, ready, connected: room.connected,
    names: room.players.map(person => person.name), votes: room.players[index].votes,
    results: !ready ? null : room.capacity ? resultCache.get(room).map(({id,score})=>({id,score})) : resultCache.get(room),
    feedback: room.feedback ? {
      submitted: !!room.feedback.ratings[index], locked: room.feedback.ratings.some(Boolean),
      forecast: room.feedback.forecast,
      ratings: room.feedback.completedAt ? room.feedback.ratings : null
    } : null,
    selected: room.selected
  };
}
async function api(request, response, url) {
  if (request.method === 'GET' && url.pathname === '/api/catalog') return send(response, 200, { movies, deck, modelInfo: { ...modelInfo, neuralRatings }, genres, languages, cinemas });
  if (request.method === 'GET' && url.pathname === '/api/network') {
    const addresses = Object.values(networkInterfaces()).flat()
      .filter(info => info.family === 'IPv4' && !info.internal).map(info => info.address);
    return send(response, 200, { addresses });
  }
  if (request.method === 'POST' && url.pathname === '/api/rooms') {
    const input = await body(request);
    let code;
    do { code = randomBytes(3).toString('hex').toUpperCase(); } while (rooms.has(code));
    const room = { code, weights: {}, deck: createDeck(), players: [player(cleanName(input.name, 'Player 1'), input.previousToken), player('Partner')], connected: false, selected: null };
    if (input.capacity !== undefined) {
      if (!Number.isInteger(input.capacity) || input.capacity < 3 || input.capacity > 10) fail(400,'Choose 3 to 10 people.');
      room.capacity=input.capacity;
      room.strategy=input.strategy ?? 'combined';
      if (!['fair','nash','tracking','combined','attention','equitable','sasrec','calibrated','hybrid','blend'].includes(room.strategy)) fail(400,'Unknown group strategy.');
      room.players.pop();
    }
    rooms.set(code, room);
    await save();
    return send(response, 201, { token: room.players[0].token, state: snapshot(room, 0) });
  }
  const match = url.pathname.match(/^\/api\/rooms\/([a-f0-9]{6})(?:\/(join|local|draft|edit|preferences|vote|finish|undo|choose|rate|name|again))?$/i);
  if (!match) fail(404, 'Endpoint not found.');
  const room = rooms.get(match[1].toUpperCase());
  if (!room) fail(404, 'This room could not be found. Check your code.');
  const action = match[2];
  if (request.method === 'POST' && action === 'join') {
    if (room.capacity) {
      const input = await body(request);
      const slot = room.players.length;
      if (slot >= room.capacity) fail(409,'This group is full.');
      const guest = player(cleanName(input.name,'Player '+(slot+1)),input.previousToken);
      if (room.players.some(p=>p.profileId===guest.profileId)) fail(409,'Already in this group.');
      room.players.push(guest);
      room.connected = room.players.length === room.capacity;
      if (room.connected) freezeProfiles(room);
      await save();
      return send(response,200,{token:guest.token,state:snapshot(room,slot)});
    }
    if (room.connected) fail(409, 'This room already has two people.');
    const input = await body(request);
    if (room.connected) fail(409, 'This room already has two people.');
    const guest = player(cleanName(input.name, 'Partner'), input.previousToken);
    if (guest.profileId === room.players[0].profileId) fail(409, 'Use a different player profile to join.');
    room.players[1] = guest;
    room.connected = true;
    freezeProfiles(room);
    await save();
    return send(response, 200, { token: room.players[1].token, state: snapshot(room, 1) });
  }
  const auth = request.headers.authorization?.replace(/^Bearer /, '');
  const index = room.players.findIndex(person => person.token === auth);
  if (index < 0) fail(401, 'Join the room to continue.');
  if (request.method === 'GET' && !action) return send(response, 200, snapshot(room, index));
  if (request.method !== 'POST') fail(405, 'Method not allowed.');
  const input = await body(request);
  const person = room.players[index];
  if (action === 'again') {
    if (!room.capacity || !room.feedback?.completedAt) fail(409,'Everyone must rate this movie first.');
    if (!room.nextRoom) {
      let code;
      do { code = randomBytes(3).toString('hex').toUpperCase(); } while (rooms.has(code));
      const next = { code, capacity:room.capacity, strategy:room.strategy || 'fair',
        players:room.players.map(p=>player(p.name,p.token)), connected:true, deck:createDeck(), selected:null };
      freezeProfiles(next);
      room.nextRoom=code;
      rooms.set(code,next);
      await save();
    }
    const next=rooms.get(room.nextRoom);
    return send(response,200,{token:next.players[index].token,state:snapshot(next,index)});
  }
  if (action === 'local') {
    if (room.capacity) fail(409,'Use the group join button.');
    if (index !== 0 || room.connected) fail(409, 'The partner seat is already taken.');
    const partner = player('Partner', input.previousToken);
    if (partner.profileId === room.players[0].profileId) fail(409, 'Use a different partner profile.');
    room.players[1] = partner;
    room.connected = true;
    freezeProfiles(room);
    await save();
    return send(response, 200, { token: room.players[1].token, state: snapshot(room, 1) });
  }
  if (room.feedback?.ratings.some(Boolean) && ['undo', 'choose'].includes(action)) {
    fail(409, 'This movie already has a rating. Start a new room for another pick.');
  }
  if (action === 'edit') {
    if (swipingStarted(room)) fail(409, 'Preferences are locked after the first swipe.');
    if (!person.filters || (!room.capacity && room.conflictCount != null)) fail(409, 'Your preferences are already editable.');
    if (room.capacity) delete room.conflictCount;
    if (setupComplete(room)) room.reconfirm = true;
    for (const player of room.players) {
      if (!player.filters) continue;
      player.baseline ??= { ...player.filters, genres: player.preferences || [] };
      drafts.set(player, {filters:player.filters, genres:player.preferences || []});
      delete player.filters;
      delete player.preferences;
      delete player.deck;
    }
    await save();
    return send(response, 200, snapshot(room, index));
  }
  if (action === 'preferences' || action === 'draft') {
    if (setupComplete(room)) fail(409, 'Both players have confirmed their choices.');
    if (Object.keys(person.votes).length) fail(409, 'Preferences are locked after swiping.');
    const choices = input.genres;
    if (!Array.isArray(choices) || choices.length > 4 || !choices.every(name => genres.includes(name))) {
      fail(400, 'Choose up to four genres.');
    }
    const filters = { languages: input.languages ?? [], cinemas: input.cinemas ?? [], languageMode: input.languageMode ?? 'required' };
    if (!['required','preferred'].includes(filters.languageMode)) fail(400, 'Invalid language mode.');
    if (!Array.isArray(filters.languages) || !Array.isArray(filters.cinemas)
        || !filters.languages.every(code => typeof code === 'string' && Object.hasOwn(languages, code))
        || !filters.cinemas.every(name => cinemas.includes(name))) fail(400, 'Invalid language or cinema.');
    const partner = room.players[1 - index];
    if (action === 'draft') {
      if (person.filters && room.conflictCount == null) fail(409, 'Already confirmed.');
      drafts.set(person, { filters, genres: [...new Set(choices)] });
      return send(response, 200, { shared: true });
    }
    const pool = movies.filter(movie => accepts(movie, filters));
    if (pool.length < 12) fail(400, 'Too few films. Try another language or cinema.');
    drafts.delete(person);
    if (room.capacity) {
      if (person.filters) fail(409,'Reopen preferences before changing your choices.');
      if (pool.length < 17) fail(400,'Choose at least 17 films for 12 swipes and five recommendations.');
      person.filters=filters;
      person.preferences=[...new Set(choices)];
      const common=pool.filter(m=>room.players.every(p=>accepts(m,p.filters)));
      if (common.length<17) room.conflictCount=common.length;
      if (setupComplete(room)) {
        delete room.reconfirm;
        // Keep five titles unseen by everyone, even if every swipe is a pass.
        const shuffled=[...common];
        for (let i=shuffled.length-1;i>0;i--) {
          const j=Math.floor(Math.random()*(i+1));
          [shuffled[i],shuffled[j]]=[shuffled[j],shuffled[i]];
        }
        room.reserve=shuffled.splice(0,5).map(m=>m.id);
        for (const p of room.players) {
          delete p.baseline;
          p.deck=filteredDeck(shuffled,p.preferences,p===room.players[0]?{}:room.players[0],p.filters);
          p.adaptive=true;
        }
        startSwiping(room,common);
      }
      await save();
      return send(response,200,snapshot(room,index));
    }
    // An active revision of a conflicting confirmation must be confirmed again.
    if (drafts.has(partner) && partner.filters) delete partner.filters;
    const common = pool.filter(movie => accepts(movie, partner.filters));
    person.filters = filters;
    person.preferences = [...new Set(choices)];
    person.adaptive = true;
    if (common.length < 12) {
      // Preserve both confirmations so either player can resolve the conflict.
      room.conflictCount = common.length;
      await save();
      return send(response, 200, snapshot(room, index));
    }
    delete room.conflictCount;
    if (setupComplete(room)) {
      delete room.reconfirm;
      for (const player of room.players) delete player.baseline;
    }
    if(setupComplete(room)){
      room.reserve=common.length>12 ? [common[Math.floor(Math.random()*common.length)].id] : [];
      const cards=common.filter(m=>!room.reserve.includes(m.id));
      partner.deck=filteredDeck(cards,partner.preferences,{},partner.filters);
      person.deck=filteredDeck(cards,person.preferences,partner,filters);
      startSwiping(room,cards);
    } else {
    const restricted = [filters, partner.filters].some(f => f?.languages.length || f?.cinemas.length);
    if (partner.filters && !Object.keys(partner.votes).length) {
      partner.deck = restricted ? filteredDeck(common, partner.preferences, {}, partner.filters)
        : [...personalDeck(room.deck, partner.preferences)];
    }
    person.deck = restricted ? filteredDeck(common, person.preferences, partner, filters)
      : [...personalDeck(room.deck, person.preferences)];
    }
  } else if(action==='finish'){
    if(!room.continuous || room.stop || !setupComplete(room) || room.players.some(p=>Object.keys(p.votes).length<3)) fail(409,'Everyone needs three swipes first.');
    checkPrediction(room,true);
  } else if (action === 'vote') {
    if(room.stop) fail(409,'Recommendations are ready.');
    if (!setupComplete(room)) fail(409, 'Both players must confirm their preferences before swiping.');
    const next = (person.deck || room.deck).find(id => !person.votes[id]);
    if (!next || input.movieId !== next || !['like', 'pass', 'watched'].includes(input.vote)) fail(409, 'This card has already been rated or is invalid.');
    person.preferences ??= [];
    person.votes[next] = input.vote;
    room.swipingStarted = true;
    const position = Object.keys(person.votes).length;
    if (person.adaptive && position < Math.min(12,person.deck.length) && position % 2 === 0) {
      const shared = person.deck.filter((_, i) => i > position);
      const restricted = room.players.some(p => p.filters?.languages.length || p.filters?.cinemas.length);
      const pool = restricted || room.capacity || room.continuous ? movies.filter(movie => !room.reserve?.includes(movie.id) && room.players.every(p => accepts(movie, p.filters))) : undefined;
      const discovery = nextDiscovery(person.votes, person.preferences, shared, pool);
      if (discovery) person.deck[position] = discovery.id;
    }
    resultCache.delete(room);
    room.selected = null;
    delete room.feedback;
    checkPrediction(room);
  } else if (action === 'undo') {
    delete room.stop;
    const previous = Object.keys(person.votes).at(-1);
    if (previous) {
      room.swipingStarted = true;
      delete person.votes[previous];
    }
    resultCache.delete(room);
    room.selected = null;
    delete room.feedback;
  } else if (action === 'name') {
    person.name = cleanName(input.name, index === 0 ? 'Player 1' : 'Partner');
  } else if (action === 'rate') {
    if (!room.selected || room.selected !== input.movieId || !Number.isInteger(input.rating)
        || input.rating < 1 || input.rating > 5) fail(400, 'Choose 1 to 5 stars for the current pick.');
    const feedback = room.feedback;
    if (!feedback) fail(409, 'Select the movie again to begin rating.');
    if (feedback.ratings[index] && feedback.ratings[index] !== input.rating) fail(409, 'Rating already submitted.');
    feedback.ratings[index] = input.rating;
    if (feedback.ratings.every(Boolean) && !feedback.completedAt) {
      feedback.completedAt = Date.now();
      if (!feedback.individual) feedback.individual = [0.5, 0.5];
      remember(room);
    }
  } else if (action === 'choose') {
    const state = snapshot(room, index);
    if (room.capacity) {
      const pick = state.ready && resultCache.get(room).find(r=>r.id===input.movieId);
      if (!pick) fail(400,'Choose a group recommendation.');
      room.selected=pick.id;
      room.feedback={individual:pick.predicted,reference:pick.reference,ratings:room.players.map(()=>null),forecast:pick.score/100,
        base:pick.base,mutual:false,selectedAt:Date.now()};
      await save();
      return send(response,200,snapshot(room,index));
    }
    if (!state.ready || ![...state.results.matches, ...state.results.predictions].some(result => result.movie.id === input.movieId)) {
      fail(400, 'Choose a movie from your results.');
    }
    const pick = [...state.results.matches, ...state.results.predictions].find(result => result.movie.id === input.movieId);
    room.selected = input.movieId;
    room.feedback = { individual: pick.predicted, ratings: [null, null], forecast: pick.forecast, base: pick.base,
      mutual: pick.mutual, selectedAt: Date.now() };
  } else {
    fail(404, 'Endpoint not found.');
  }
  await save();
  return send(response, 200, snapshot(room, index));
}

const server = http.createServer(async (request, response) => {
  try {
    const url = new URL(request.url, 'http://localhost');
    if (url.pathname.startsWith('/api/')) return await api(request, response, url);
    const publicDirectory = path.join(root, 'public');
    const file = path.resolve(publicDirectory, '.' + decodeURIComponent(url.pathname === '/' ? '/index.html' : url.pathname));
    if (!file.startsWith(publicDirectory + path.sep)) fail(403, 'Forbidden.');
    const content = await readFile(file);
    response.writeHead(200, { 'Content-Type': mime[path.extname(file)] || 'application/octet-stream', 'Cache-Control':'no-cache' });
    response.end(content);
  } catch (error) {
    if (!error.status && error.code !== 'ENOENT') console.error(error);
    send(response, error.status || (error.code === 'ENOENT' ? 404 : 500), { error: error.status ? error.message : 'Unable to complete the request.' });
  }
});

const port = Number(process.env.PORT || 3000);
server.listen(port, '0.0.0.0', () => console.log(`MovieMatch is ready at http://localhost:${server.address().port}`));
