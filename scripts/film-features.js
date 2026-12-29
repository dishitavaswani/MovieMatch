import {createRequire} from 'node:module';

export async function loadFeatures(ids){
  const {DuckDBInstance}=createRequire(import.meta.url)('../.data/india-node/node_modules/@duckdb/node-api');
  const db=await (await DuckDBInstance.create()).connect();
  const rows=await db.runAndReadAll(`select tmdb_id,to_json(actors[:8]),to_json(directors),
    to_json(themes),to_json(mini_themes),to_json(nanogenres)
    from '.data/films.parquet' join (select distinct id from '.data/cinema.csv') on id=tmdb_id
    qualify count(*) over(partition by tmdb_id)=1`);
  const vectors=new Map(),coverage={movies:0,actor:0,director:0,theme:0,style:0};
  for(const [id,...raw] of rows.getRows()){
    if(!ids.has(Number(id)))continue;
    const fields=raw.map(x=>JSON.parse(x)||[]);
    const v=embedding(...fields);
    vectors.set(Number(id),v);
    coverage.movies++;
    for(const key of new Set([...v.keys()].map(k=>k.split(':')[0])))coverage[key]++;
  }
  db.closeSync();
  return {vectors,coverage};
}

export function embedding(actors,directors,themes,mini,styles){
  const vector=new Map();
  const add=(key,values)=>{
    const terms=new Set(values.filter(Boolean));
    for(const term of terms)vector.set(key+':'+term,.5/Math.sqrt(terms.size));
  };
  add('actor',actors.map(p=>p.slug));
  add('director',directors.map(p=>p.slug));
  add('theme',themes.concat(mini));
  add('style',styles.flatMap(s=>s.toLowerCase().split(/, */)));
  return vector;
}

export function similarity(x,y){
  if(!x||!y)return 0;
  if(x.size>y.size)[x,y]=[y,x];
  let sum=0;
  for(const [key,value] of x)sum+=value*(y.get(key)||0);
  return sum;
}
