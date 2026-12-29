import {readFileSync,writeFileSync} from 'node:fs';
const dir=new URL('../data/',import.meta.url);
const now=new Date();
const releases=new Map();
for(const path of ['top','year/genre='+now.getFullYear(),'top/skip=50','top/skip=100']){
  try {
    const res=await fetch('https://v3-cinemeta.strem.io/catalog/movie/'+path+'.json',{signal:AbortSignal.timeout(15000)});
    if(!res.ok) throw Error(res.status);
    for(const m of (await res.json()).metas){
      const date=new Date(m.released);
      if(!m.name || !/^tt\d+$/.test(m.imdb_id) || !(date<=now && now-date<366*86400000) || !m.genre?.length) continue;
      releases.set(m.imdb_id,{id:m.imdb_id,title:m.name,year:date.getUTCFullYear(),released:date.toISOString().slice(0,10),
        genres:m.genre,tmdbId:Number(m.moviedb_id)||null});
    }
  }catch(e){console.warn(path,e.message)}
}
if(!releases.size) throw Error('No releases found. Keeping existing snapshot.');
const file=new URL('releases.json',dir);
let prior=[];
try{prior=JSON.parse(readFileSync(file))}catch(e){if(e.code!=='ENOENT')throw e}
for(const m of prior) if(!releases.has(m.id)) releases.set(m.id,m);
writeFileSync(file,JSON.stringify([...releases.values()],null,2));
console.log(releases.size);
