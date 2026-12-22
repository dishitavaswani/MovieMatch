import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
import { replay, interval, scoreRows } from './choices.js';
import { shortlist } from '../retrieval.js';

const mean = xs => xs.reduce((s,x)=>s+x,0)/xs.length;
const weights = [.4,.25,.15,.1,.1];
function measure(picks) {
  assert.equal(picks.length,5);
  const hits = picks.map(r=>Number(Math.min(...r.ratings)>=4));
  return { expected:hits.reduce((s,h,i)=>s+h*weights[i],0), top:hits[0], p5:mean(hits) };
}

function summarize(pairs, key, first, last) {
  const report = {first,last,pairs:pairs.length};
  for (const metric of Object.keys(pairs[0][0][key][first].learning)) {
    const values = arm=>pairs.map(trials=>mean(trials.map(t=>
      mean(t[key].slice(first,last+1).map(r=>r[arm][metric])))));
    const learning=values('learning'), frozen=values('frozen');
    report[metric]={learning:mean(learning),frozen:mean(frozen),
      ...interval(learning.map((x,i)=>x-frozen[i]))};
  }
  return report;
}

function trend(pairs,key,metric) {
  return interval(pairs.map(trials=>mean(trials.map(t=>{
    const d=t[key].map(r=>r.learning[metric]-r.frozen[metric]);
    return mean(d.slice(20,30))-mean(d.slice(1,10));
  }))));
}

export function compareFixed(pairs) {
  let seed=731;
  const random=()=> (seed=seed*16807%2147483647)/2147483647;
  const all=[], matched=[];
  for (const {a,b,pool} of pairs) {
    const time=m=>Math.max(a.times.get(m),b.times.get(m));
    const rows=[...pool].sort((x,y)=>time(x)-time(y)||x.movieLensId-y.movieLensId)
      .slice(0,310).map(movie=>({movie,time:time(movie)*1000,
        scores:[a.neural.predict(movie),b.neural.predict(movie)],
        ratings:[a.later.get(movie),b.later.get(movie)]}));
    const nights=Array.from({length:30},(_,i)=>rows.slice(i*10,i*10+10));
    const holdout=rows.slice(300);
    assert.equal(new Set(rows.map(r=>r.movie.movieLensId)).size,rows.length);
    const filters=[a,b].map(p=>({...p.filters,languageMode:'preferred'}));
    const offsets=nights.map(random);
    const trials=Array.from({length:5},(_,run)=>{
      const ranks=offsets.map(x=>[.4,.65,.8,.9,1].findIndex(t=>(x+run/5)%1<t));
      const fixed=[], chronological=[];
      let baseline;
      function observe(history,picks,i) {
        if (picks) chronological.push({learning:measure(picks)});
        if (holdout.length!==10) return;
        // The probe is read-only. Never pass a probe movie to learnNight.
        const learning=measure(shortlist(scoreRows(holdout,history,filters),5));
        if (i===0) baseline=learning;
        fixed.push({learning,frozen:baseline});
      }
      const learning=replay(nights,ranks,'explore',{filters,observe});
      const frozen=replay(nights,ranks,'frozen',{filters,observe:(_,picks,i)=>{
        chronological[i].frozen=measure(picks);
      }});
      chronological.forEach((r,i)=>{
        r.learning.chosen=learning[i].chosen;
        r.frozen.chosen=frozen[i].chosen;
      });
      assert.deepEqual(chronological[0].learning,chronological[0].frozen);
      assert.equal(fixed.length,holdout.length===10 ? 31 : 0);
      return {chronological,fixed};
    });
    all.push(trials);
    if (holdout.length===10) matched.push(trials);
  }
  const windows=[[1,9],[10,19],[20,29],[1,29]];
  const summary=(sample,key)=>({
    windows:windows.map(([i,j])=>summarize(sample,key,i,j)),
    trend:trend(sample,key,'expected'),
    byPriorNights:Array.from({length:key==='fixed'?31:30},(_,i)=>summarize(sample,key,i,i))
  });
  const report={weights,repeat:5,all:summary(all,'chronological'),
    chronological:summary(matched,'chronological'),fixed:summary(matched,'fixed')};
  writeFileSync('data/fixed-results.json',JSON.stringify(report,null,2));
  console.log(all.length,matched.length,report.all.windows.at(-1).chosen,report.fixed.byPriorNights[30]);
}
