import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {movies} from '../catalog.js';

const read = name => JSON.parse(readFileSync('data/'+name+'.json'));
const [original,before,after] = ['original','before','after'].map(k=>read('coverage-'+k));
const audit=read('audit-results'), carry=read('carry-results');
const sizes=[3,4,5,6,7,8,9,10];
const modes=['combined','blend','carryBlend'];
const modeNames=['Nash + tracking','Frequent-viewer blend','Blend + four ranked carryovers'];
const sum=(data,fn)=>sizes.reduce((acc,n)=>acc+fn(data[n]),0);
const count=data=>sum(data,d=>d.groups);
const avg=(data,key,fn)=>sum(data,d=>d.groups*fn(d[key]))/count(data);
const pct=x=>(x*100).toFixed(3);
const liked=d=>d.chronological[3].liked;
for(const n of sizes){
  for(const key of ['groups','added','bollywood']) assert.equal(before[n][key],after[n][key]);
  for(const key of modes){
    const old=key==='carryBlend'?carry[n].blend:audit[n][key];
    assert.equal(liked(original[n][key]),liked(old));
  }
}
const extra=read('expanded-neural'), links=read('expanded-ids');
const hindi=movies.filter(m=>m.cinema==='Bollywood' && extra.items[links[m.id]]);
const rows=[
'# Expanded MovieLens 32M replay','',
'The original neural trainer consumed all eligible ratings, then exported only the initial catalogue. The expanded run keeps additional vectors from the same nine-epoch training process. It verifies the original histories and exclusion list before training. The supplement belongs to the replay checkpoint only. Different neural training splits can learn incompatible coordinates.','',
extra.used.toLocaleString('en-US')+' training ratings. '+Object.keys(links).length+' additional IDs matched through TMDB. '+Object.keys(extra.items).length+' have training ratings, including '+hindi.length+' Bollywood titles with '+hindi.reduce((s,m)=>s+extra.items[links[m.id]].count,0)+' training ratings.','',
'## Member like rate (%)','',
'Policy | Original pools | Expanded fallback | Expanded neural | Change on expanded pools (pp) | Fixed after 30, before → after',
'---|---:|---:|---:|---:|---:'];
for(const [i,key] of modes.entries()){
  const [o,b,a]=[original,before,after].map(d=>avg(d,key,liked));
  rows.push([modeNames[i],pct(o),pct(b),pct(a),pct(a-b),[before,after].map(d=>pct(avg(d,key,x=>x.fixed[3].liked))).join(' → ')].join(' | '));
}
rows.push('',
'The original '+count(original)+' groups reproduce the saved audit at each size. Extending the same reviewers’ histories changes the initial cards, group formation and candidate pools. Compare the two expanded columns on the same '+count(after)+' groups to isolate the model effect. Each group counts equally. Ages of the films and language preferences reflect the replay, not the current live questionnaire.','',
'Groups of 3–10, 30 nights, five matched trajectories, 40/25/15/10/10 rank draws, four-star threshold, nights 2–30 for chronological rates. Ten held-out films for the fixed probe. Only the chosen title updates feedback. Carryover is offline.','',
'Of '+count(after)*300+' fresh candidate slots across all 30 nights, '+sum(after,d=>d.added)+' were additional films and '+sum(after,d=>d.bollywood)+' were Bollywood films. Counts can overlap. A jointly rated pool strongly favors widely rated films.','',
'Size | Groups | New slots | Bollywood slots | Nash before (%) | Nash after (%)',
'---|---:|---:|---:|---:|---:');
for(const n of sizes) rows.push([n,after[n].groups,after[n].added,after[n].bollywood,pct(liked(before[n].combined)),pct(liked(after[n].combined))].join(' | '));
rows.push('','## Individual diagnostic','',
'After the first 24 chronological ratings, predict later ratings for newly linked movies from the 12 adaptive swipes. A score of 0.5 or more predicts four or five stars. Each rating counts once. This is binary classification, separate from group choice. Lower Brier is better.','',
'Subset | Reviewers | Ratings | Accuracy before (%) | Accuracy after (%) | Always below four (%) | Brier before → after',
'---|---:|---:|---:|---:|---:|---:');
for(const k of ['added','bollywood']){
  const [b,a]=['before','after'].map(v=>read('individual-'+v)[k]);
  for(const key of ['n','likes','users']) assert.equal(b[key],a[key]);
  rows.push([k,a.users,a.n,pct(b.correct/b.n),pct(a.correct/a.n),pct(1-a.likes/a.n),[b,a].map(r=>(r.squared/r.n).toFixed(5)).join(' → ')].join(' | '));
}
rows.push('','Class imbalance makes a constant negative prediction competitive. These results do not establish a reliable group lift or measure real group satisfaction.','');
writeFileSync('data/expanded-report.md',rows.join('\n'));
