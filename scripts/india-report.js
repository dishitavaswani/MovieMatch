import {readFileSync,writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';

const pct=x=>(100*x).toFixed(2);
const lines=[
'# Indian cinema replay',
'',
'[Letterboxd 140M](https://huggingface.co/datasets/titouann/letterboxd-140M-movies-ratings-2026) provides individual star ratings but no rating timestamps. The Indian subset uses unique TMDB matches to MovieMatch cinema labels. Bollywood follows the app’s Hindi + Indian production definition. Membership is a proxy based on substantial Indian film history and at least four 4+ ratings in the opening 24. It does not establish nationality, stated preferences or a preference over other cinema.',
'',
'The prior MovieLens audit included just eight Bollywood slots out of 210,600 expanded candidate slots. Restricting MovieLens to Indian titles left only nine reviewers with at least 334 ratings. Even the best triple shared 172 after the first 24. An exact chronological 30-night replay is therefore unavailable.',
'',
'## Method',
'',
'- Seed 731 permutes histories before looking at targets. Use 12 adaptive swipes from 24 cards. The first two cards inform filters and genre seeds as in the historical benchmark. Time comes from simulated positions, one day per step. Real viewing order and time decay cannot be validated here.',
'- All reviewers meeting the stated history cutoff are held out, including those who do not form groups. Fit the same 24-dimensional, nine-epoch like/pass neural trainer on shorter histories with at least 13 ratings. Each fit uses only the specified Indian or Hindi subset.',
'- Form groups by shared titles, searching up to 80 candidates per seat without looking at their later scores. Membership is disjoint within each size. Reviewers can recur across sizes. Require ten fresh, jointly rated films per night plus ten unseen fixed probe films. No missing rating is filled in.',
'- Base is the expanded MovieLens replay model. Local blends 75% newly trained predictions with 25% base when available. Popularity uses training-only four-star rates with five pseudo-likes and five pseudo-passes. All three use identical Nash tracking, language and diversity adjustments and the same feedback updater. Only the initial personal scores change.',
'- Five matched trajectories sample ranks with 40/25/15/10/10 percent weights. Only the chosen title supplies feedback. Likes are 4+ stars. Average member like rates exclude night one. Least satisfied member and gap use all nights. Fixed measures the final expected like rate on the same ten held-out films.',
'- Intervals in percentage points use paired per-group differences and a normal approximation. Small samples are exploratory. Each group counts once in the pooled result. Sizes with no qualifying groups receive no score.',
];
for(const name of process.argv.slice(2)){
  const {stats:s,sizes}=JSON.parse(readFileSync('data/'+name+'.json'));
  const rows=Object.values(sizes),count=rows.reduce((v,r)=>v+r.groups,0);
  const nights=rows[0].nights;
  lines.push('', '## '+(name.startsWith('hindi')?'Bollywood':'Indian cinema')+' · '+nights+' nights','',
    s.total+' ratings ('+s.hindi+' Hindi) from '+s.users+' viewers. Training used '+s.used+' ratings ('+s.trainHindi+' Hindi) from '+s.trainUsers+' reviewers on '+s.items+' titles. History cutoff '+s.minimum+'. Eligible held-out viewers '+s.test+'. Matched groups '+count+'.','',
    'Size | Groups | Base % | Local % | Change pp | Approx. 95% interval | Popularity %',
    '---|---:|---:|---:|---:|---:|---:');
  for(const [size,r] of Object.entries(sizes)){
    if(!r.groups){lines.push(size+' | 0 | — | — | — | — | —');continue}
    lines.push([size,r.groups,pct(r.base.liked),pct(r.india.liked),pct(r.india.liked-r.base.liked),
      r.paired?pct(r.paired.low)+' to '+pct(r.paired.high):'—',pct(r.popularity.liked)].join(' | '));
  }
  if(!count)continue;
  const avg=(m,k)=>rows.filter(r=>r.groups).reduce((sum,r)=>sum+r.groups*r[m][k],0)/count;
  const h=rows.reduce((v,r)=>v+(r.hindi||0),0);
  assert(h<=count*nights*10);
  lines.push('',h+' Hindi candidate slots of '+count*nights*10+'. Local minus base '+pct(avg('india','liked')-avg('base','liked'))+' percentage points.','',
    'Policy | Likes % | All liked % | Least satisfied % | Gap pp | Fixed %','---|---:|---:|---:|---:|---:');
  for(const m of ['base','india','popularity']) lines.push([m,...['liked','unanimous','worst','gap','fixed'].map(k=>pct(avg(m,k)))].join(' | '));
}
writeFileSync('data/india-report.md',lines.join('\n')+'\n');
