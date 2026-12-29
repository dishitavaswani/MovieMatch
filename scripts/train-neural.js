import {fitNeural} from './neural-core.js';
﻿import { createReadStream, readFileSync, writeFileSync, renameSync } from 'node:fs';
import { createInterface } from 'node:readline';

const directory = new URL('../data/', import.meta.url);
const data = name => new URL(name, directory);
const small = JSON.parse(readFileSync(data('movielens-model.json')));
const catalog = new Set(small.movies.map(movie => movie.id));
// Protect the original benchmark even if anonymous IDs changed between releases.
const replay = process.argv.includes('--replay32');
const expanded=process.argv.includes('--expanded');
const extra=new Set();
let additional=[];
const extended=[];
if(expanded){
  if(!replay) throw Error('Use --replay32 for expanded training');
  const {movies}=await import('../catalog.js');
  const links=JSON.parse(readFileSync(data('ml-32m/expanded-links.json')));
  const mapping={};
  for(const m of movies){
    const id=links[m.tmdbId];
    if(!m.movieLensId && id && !catalog.has(id) && !extra.has(id)){
      extra.add(id);
      mapping[m.id]=id;
    }
  }
  writeFileSync(data('expanded-ids.json'),JSON.stringify(mapping));
}
const benchmark = [];
let history = [];
let overlaps = false;
const fingerprints = new Set();
for (const line of readFileSync(data('ml-latest-small/ratings.csv'), 'utf8').trim().split(/\r?\n/).slice(1)) {
  const [user, movie, , timestamp] = line.split(',');
  if (replay || +user >= 301) fingerprints.add(movie + ':' + timestamp);
}
const starts = [0];
const ids = new Map();
const records = new Int32Array(33000000);
let used = 0;
let previous = '';
const excludedUsers = [];
let excluded = false;
let skipped = 0;
let total = 0;
function finishUser() {
  if (replay && !overlaps && history.length >= 1000 && benchmark.length < 2200) {
    benchmark.push(history);
    if(expanded) extended.push([...history,...additional]);
    excluded = true;
  }
  history = [];
  additional=[];
  overlaps = false;
  if (excluded) {
    used = starts.at(-1);
    excludedUsers.push(previous);
    skipped++;
  } else starts.push(used);
}
const lines = createInterface({ input: createReadStream(data('ml-32m/ratings.csv')), crlfDelay: Infinity });
for await (const line of lines) {
  const [user, movie, rating, timestamp] = line.split(',');
  if (user === 'userId') continue;
  if (previous !== user) {
    if (previous) finishUser();
    previous = user;
    excluded = false;
  }
  total++;
  if (fingerprints.has(movie + ':' + timestamp)) {
    overlaps = true;
    excluded = true;
  }
  if (replay && benchmark.length < 2200 && catalog.has(+movie)) history.push([+movie, +rating, +timestamp]);
  const id = Number(movie);
  if(expanded && benchmark.length<2200 && extra.has(id)) additional.push([id,+rating,+timestamp]);
  if (!ids.has(id)) ids.set(id, ids.size + 1);
  records[used++] = ids.get(id) * (Number(rating) >= 4 ? 1 : -1);
}
finishUser();
if (total !== 32000204 || used > records.length) throw Error('Unexpected rating count ' + total);
console.log({ total, used, users: starts.length - 1, skipped });

if(expanded){
  const {deepStrictEqual}=await import('node:assert/strict');
  deepStrictEqual(excludedUsers,JSON.parse(readFileSync(data('ml-32m/replay-excluded.json'))));
  deepStrictEqual(benchmark,JSON.parse(readFileSync(data('ml-32m/replay.json'))));
  writeFileSync(data('ml-32m/expanded.json'),JSON.stringify(extended));
  console.log('Expanded IDs',extra.size);
} else {
if (replay) writeFileSync(data('ml-32m/replay.json'), JSON.stringify(benchmark));
writeFileSync(data(replay ? 'ml-32m/replay-excluded.json' : 'ml-32m/excluded.json'), JSON.stringify(excludedUsers));
}
const pairwise = process.argv.includes('--pairwise');
const artifact = replay ? 'ml-32m/replay-model.json' : pairwise ? 'neural-ranking.json' : 'neural-v2.json';
const {width,items}=fitNeural({records,used,starts,ids,exportIds:expanded?extra:catalog,pairwise});
const destination=expanded?'expanded-neural.json':artifact;
writeFileSync(data(destination + '.tmp'), JSON.stringify({ width, used, skipped, items }));
renameSync(data(destination + '.tmp'), data(destination));
