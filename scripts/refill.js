import { writeFileSync } from 'node:fs';
import { accepts } from '../catalog.js';
import { replay, interval } from './choices.js';

const mean = xs => xs.reduce((a,b)=>a+b,0)/xs.length;
const modes = ['genres','required','refilled','preferred','mixed'];
export function compareRefill(pairs) {
  let seed = 731;
  const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const results = pairs.map(({a,b,pool},index)=>{
    const time = m => Math.max(a.times.get(m),b.times.get(m));
    const rows = [...pool].sort((x,y)=>time(x)-time(y)||x.movieLensId-y.movieLensId)
      .slice(0,300).map(movie=>({movie,time:time(movie)*1000,
        scores:[a.neural.predict(movie),b.neural.predict(movie)],
        ratings:[a.later.get(movie),b.later.get(movie)]}));
    const nights = Array.from({length:30},(_,i)=>rows.slice(i*10,i*10+10));
    const clocks = nights.map(n=>n.at(-1).time);
    const offsets = nights.map(random);
    const trials = Array.from({length:5},(_,run)=>offsets.map(x=>
      [.4,.65,.8,.9,1].findIndex(t=>(x+run/5)%1<t)));
    const out = {};
    for (const mode of modes) {
      const filters = mode==='genres' ? [] : [a,b].map((p,i)=>({...p.filters,
        languageMode:mode==='preferred'||(mode==='mixed' && index%2===i) ? 'preferred':'required'}));
      const decks = nights.map(n=>n.filter(r=>filters.every(f=>accepts(r.movie,f))));
      const refill = mode==='refilled'||mode==='mixed';
      out[mode]=trials.map(ranks=>replay(decks,ranks,'explore',{filters,refill,clocks}));
    }
    return out;
  });
  function summarize(start,end,matched) {
    const report={start,end};
    const series={};
    for (const mode of modes) {
      const samples=results.map(pair=>pair[mode].map(run=>run.slice(start-1,end)
        .filter((row,i)=>row && (!matched || modes.every(m=>pair[m][0][i+start-1])))));
      const valid=samples.filter(runs=>runs[0].length);
      const stats=report[mode]={pairs:valid.length,nights:valid.reduce((n,r)=>n+r[0].length,0)};
      for (const key of ['chosen','top','p5','added']) {
        const values=valid.map(runs=>mean(runs.map(run=>mean(run.map(row=>row[key])))));
        stats[key]=mean(values);
        if (key==='chosen') series[mode]=values;
      }
      if (matched && series.required) {
        for (const base of ['required','genres']) stats['vs_'+base]=interval(series[mode].map((v,i)=>v-series[base][i]));
      }
    }
    return report;
  }
  const windows=[[2,10],[11,20],[21,30],[2,30]].map(w=>summarize(...w,true));
  const report={pairs:pairs.length,windows,all:summarize(2,30,false),coverage:summarize(1,30,false)};
  writeFileSync('data/refill-results.json',JSON.stringify(report,null,2));
  console.table(windows.at(-1));
}
