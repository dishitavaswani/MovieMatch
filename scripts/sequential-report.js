import {readFileSync,writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const runs=JSON.parse(readFileSync('data/sequential-results.json'));
const old=JSON.parse(readFileSync('data/welfare-results.json'));
const names={combined:'Nash + tracking',calibrated:'Calibration',sasrec:'SASRec blend',hybrid:'SASRec + calibration'};
const groups=Object.entries(runs).filter(([n])=>+n>=3).map(([,r])=>r);
const size=groups.reduce((s,g)=>s+g.groups,0);
assert.equal(size,704);
for(let n=2;n<=10;n++){
  const baseline=runs[n].combined;
  assert.deepEqual(baseline.chronological,old[n].combined.chronological);
  assert.deepEqual(baseline.longTerm,old[n].combined.longTerm);
  assert.deepEqual(baseline.fixed.map(({brier,...r})=>r),old[n].combined.fixed);
}
const pct=x=>(100*x).toFixed(2);
const lines=['# Personalized calibration and SASRec on MovieLens 32M','',
'Each group of 3-10 people counts once in the summary. All four methods use Nash social welfare with long-term tracking. The baseline reproduced the previous replay at every group size.','',
'| Method | Member likes | Lowest member like rate | Best-to-worst gap | All liked | Fixed likes after 30 | Fixed Brier after 30 |',
'| --- | ---: | ---: | ---: | ---: | ---: | ---: |'];
for(const [mode,name] of Object.entries(names)){
  const avg=f=>groups.reduce((s,g)=>s+g.groups*f(g[mode]),0)/size;
  const vals=[m=>m.chronological[3].liked,m=>m.longTerm.worst,m=>m.longTerm.gap,m=>m.chronological[3].unanimous,m=>m.fixed[3].liked].map(f=>pct(avg(f))+'%');
  lines.push('| '+[name,...vals,avg(m=>m.fixed[3].brier).toFixed(5)].join(' | ')+' |');
}
lines.push('','Likes mean at least four stars. Member and unanimous likes use selections on nights 2-30. Lowest and gap use each member’s like rate across all 30 nights. Fixed likes are rank-weighted expectations for a ten-film holdout. Brier is the mean squared probability error on all member-film holdout predictions. Lower Brier and smaller gaps are better.','',
'Deltas below are percentage points against Nash plus tracking. Brackets show approximate paired 95% intervals after averaging five runs per group. The two-person reference uses group scoring. Reviewers may recur across sizes and the smallest cohorts have high uncertainty. No multiple comparison adjustment was applied.');
for(const [mode,name] of Object.entries(names).slice(1)){
  lines.push('','## '+name,'','| People | Groups | Member likes | Lowest member | Gap | Fixed likes |','| ---: | ---: | ---: | ---: | ---: | ---: |');
  for(const [n,r] of Object.entries(runs)) {
    const row=['liked','worst','gap','fixed_liked'].map(k=>{
      const {gain,low,high}=r[mode].vsCombined[k];
      return pct(gain)+' ['+pct(low)+', '+pct(high)+']';
    });
    lines.push('| '+[n,r.groups,...row].join(' | ')+' |');
  }
}
writeFileSync('data/sequential-report.md',lines.join('\n')+'\n');
