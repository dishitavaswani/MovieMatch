import {createRequire} from 'node:module';
import {existsSync,writeFileSync} from 'node:fs';
import {movies} from '../catalog.js';

const require=createRequire(import.meta.url);
const {DuckDBInstance}=require('../.data/india-node/node_modules/@duckdb/node-api');
const c=await (await DuckDBInstance.create()).connect();
const indian=movies.filter(m=>m.tmdbId && m.cinema && ['hi','ta','te','ml','bn','mr','kn','pa','gu'].includes(m.language));
writeFileSync('.data/cinema.csv','id,lang\n'+indian.map(m=>m.tmdbId+','+m.language).join('\n'));
await c.run("SET threads=4; SET memory_limit='1GB'");
await c.run(`create temp table titles as
 select f.film_slug,f.tmdb_id,lang from '.data/films.parquet' f
 join (select distinct id,lang from '.data/cinema.csv') m on m.id=f.tmdb_id
 qualify count(*) over(partition by f.tmdb_id)=1`);
console.log((await c.runAndReadAll('select lang, count(*) from titles group by lang')).getRows());
if(process.argv.includes('--metadata')) process.exit(0);
const ratings=existsSync('.data/india-ratings.parquet')?'india-ratings':'ratings';
await c.run(`copy (select user_id,tmdb_id,rating from '.data/${ratings}.parquet' join titles using(film_slug)
 order by user_id,tmdb_id) to '.data/indian-ratings.csv' (header false)`);
