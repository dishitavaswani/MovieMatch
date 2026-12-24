import {readFileSync,writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const read=name=>JSON.parse(readFileSync('data/'+name+'-results.json'));
const a=read('audit'),c=read('carry'),previous=read('sequential');
const sizes=[3,4,5,6,7,8,9,10];
for(const n of sizes){
  assert.equal(a[n].groups,c[n].groups);
  assert.deepEqual(a[n].combined,c[n].combined);
  assert.equal(a[n].combined.chronological[3].liked,previous[n].combined.chronological[3].liked);
}
const count=sizes.reduce((s,n)=>s+a[n].groups,0);
const pct=x=>(100*x).toFixed(2);
const avg=(data,key,fn)=>pct(sizes.reduce((s,n)=>s+data[n].groups*fn(data[n][key]),0)/count);
const base=k=>avg(a,'combined',d=>d.chronological[3][k]);
const lines=[
'# What limits group recommendations?',
'',
`Each group counts equally across ${count} groups of 3–10. Five matched choice trajectories per group, 30 nights each. Like rate is the mean fraction of viewers giving the pick at least four stars on nights 2–30. The baseline matches the previous sequential replay at every size. Two-person results are in the JSON only.`,
'',
`With ten fresh titles, uniform choice averages ${base('random')}%. The original first recommendation averages ${base('first')}% along the simulated histories. Weighting ranks 1–5 by 40/25/15/10/10 gives ${base('expected')}%. Perfect hindsight under those same probabilities reaches ${base('perfect')}%. Only ${base('anyUnanimous')}% of pools contain even one unanimous like. Hindsight uses ratings for evaluation only. First-rank performance does not simulate a different feedback history.`,
'',
'## Results in percent',
'',
`From nights 2–10 to 21–30, uniform choice falls from ${avg(a,'combined',d=>d.chronological[0].random)}% to ${avg(a,'combined',d=>d.chronological[2].random)}%. Even hindsight ranking falls from ${avg(a,'combined',d=>d.chronological[0].perfect)}% to ${avg(a,'combined',d=>d.chronological[2].perfect)}%. Later pools are harder even without any model updates.`,
'',
'Strategy | Nights 2–10 | 11–20 | 21–30 | Overall | Unanimous | Least satisfied | Gap (pp) | Fixed before | Fixed after',
'---|---:|---:|---:|---:|---:|---:|---:|---:|---:',
];
for(const [data,key,label] of [[a,'combined','Nash + tracking'],[a,'allCandidates','Score all ten'],[a,'cohort','Frequent viewers only'],[a,'blend','Blend, all ten'],[c,'randomCarry','Nash + four random'],[c,'rankedCarry','Nash + four ranked'],[c,'blend','Blend + four ranked']]){
  const fields=[...[0,1,2,3].map(i=>d=>d.chronological[i].liked),d=>d.chronological[3].unanimous,d=>d.longTerm.worst,d=>d.longTerm.gap,d=>d.fixed[0].liked,d=>d.fixed[3].liked];
  lines.push([label,...fields.map(f=>avg(data,key,f))].join(' | '));
}
lines.push('',
'Least satisfied and best-to-worst gap use all 30 nights per trajectory. Fixed is the expected top-five like rate on the same ten unseen titles before and after feedback. No carryover enters that probe.',
'',
'## Matched changes in percentage points',
'',
'Size | Groups | Baseline % | Blend vs baseline | Blend + ranked vs baseline | Blend + ranked vs random carry | Blend + ranked vs Nash + ranked',
'---|---:|---:|---:|---:|---:|---:');
const ci=({gain,low,high})=>pct(gain)+' ['+pct(low)+', '+pct(high)+']';
for(const n of sizes){
  const b=c[n].blend;
  lines.push([n,a[n].groups,pct(a[n].combined.chronological[3].liked),...[a[n].blend.vsCombined,b.vsCombined,b.vsRandomCarry,b.vsRankedCarry].map(x=>ci(x.liked))].join(' | '));
}
lines.push('',
'Approximate paired 95% intervals use one average per group within size. Users recur across sizes. Large groups have few examples. These are exploratory estimates on prolific reviewers with substantial title overlap. MovieLens records individual ratings, not joint choices or real group satisfaction.',
'',
'The blend averages each personal estimate with the four-star rate from frequent reviewers outside the replay exclusion list, smoothed toward the neural movie prior with 40 pseudo-ratings. It ranks all eligible titles with Nash, feedback, diversity and exploration. The frequent-viewer-only control simply sorts by that smoothed rate.',
'',
'Carryover adds four titles from the preceding ten fresh titles, excluding the pick. Selection uses either uniform sampling without replacement or the top four after reranking before feedback. Titles expire after one extra night. No future titles or held-out ratings inform selection. The catalog available in the live app is already much larger, so this gain applies to the restricted replay only.');
writeFileSync('data/audit-report.md',lines.join('\n')+'\n');
