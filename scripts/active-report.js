import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
const primary=[],seeds=[],sizes=[];
const fmt=x=>(100*x).toFixed(2);
const metrics=['liked','worst','gap','unanimous','fixed'];
const changes=[];
for(const seed of [731,1729,4099]){
  for(const run of ['india-334-30','hindi-334-30','india-134-10','hindi-134-10']){
    const read=prefix=>JSON.parse(readFileSync('data/'+prefix+'-'+(seed===731?'':seed+'-')+run+'.json'));
    const data=read('active'),old=read('taste');
    assert.deepEqual(data.stats,old.stats);
    const label=(run.startsWith('india')?'Indian':'Bollywood')+' / '+run.split('-')[2];
    const rows=Object.entries(data.sizes).filter(([,r])=>r.groups);
    for(const [n,r] of rows){
      const base=old.sizes[n];
      for(const key of ['groups','hindi','nights'])assert.equal(r[key],base[key]);
      for(const k of metrics)assert.equal(r.ensemble[k],base.ensemble[k]);
      r.popularity=base.popularity;
      const ci=r.active.delta;
      if(seed===731)sizes.push([label,n,r.groups,...metrics.slice(0,3).map(k=>fmt(r.active[k]-r.ensemble[k])),ci?fmt(ci.low)+' to '+fmt(ci.high):'—'].join(' | '));
    }
    const count=rows.reduce((s,[,r])=>s+r.groups,0);
    const avg=(m,k)=>rows.reduce((s,[,r])=>s+r.groups*r[m][k],0)/count;
    const delta=metrics.map(k=>avg('active',k)-avg('ensemble',k));
    changes.push(delta);
    const gain=avg('active','liked')-avg('popularity','liked');
    seeds.push([seed,label,count,...delta.map(fmt),fmt(gain)].join(' | '));
    if(seed===731)for(const m of ['popularity','ensemble','active']){
      primary.push([label,count,m,...metrics.map(k=>fmt(avg(m,k)))].join(' | '));
    }
  }
}
const lines=['# Active preference learning · Indian cinema','',
'The control reproduces the [earlier ensemble](taste-report.md) exactly by size for the five reported metrics. The only intervention is which movies occupy discovery slots 3, 5, 7, 9 and 11 of the initial 12. Both methods keep the same seven fixed cards, input pool of 24, rating budget, viewers, groups, nightly candidate sets, rank draws and scoring model. Picks and subsequent feedback can diverge.','',
'The active policy uses a viewer’s responses so far to estimate like probability p. It ranks unasked, unreserved films by p(1−p) times the sum of squared training correlations with other candidates (plus 0.01), divided by one plus summed squared correlations with previous cards. This favors informative, uncertain films with limited redundancy. No unrevealed rating or future slate enters the query.','',
'Across 12 comparisons, active improved likes in '+changes.filter(d=>d[0]>1e-10).length+', least satisfied rate in '+changes.filter(d=>d[1]>1e-10).length+' and narrowed the gap in '+changes.filter(d=>d[2]<-1e-10).length+'. All three improved together in '+changes.filter(d=>d[0]>1e-10&&d[1]>1e-10&&d[2]<-1e-10).length+'.','',
'## Original seed 731 · percentages','',
'Cinema / nights | Groups | Policy | Likes | Least satisfied | Gap (pp) | Unanimous | Fixed',
'---|---:|---|---:|---:|---:|---:|---:',...primary,'',
'## Change from previous ensemble · percentage points','',
'Negative gap change means improved fairness. Likes exclude night one. Least satisfied and best-to-worst gap use all nights. Fixed uses the final held-out ten films. Each group counts equally. Different seeds reuse reviewers. Letterboxd has no rating timestamps, so order is simulated. The two horizons have different eligibility thresholds.','',
'Seed | Cinema / nights | Groups | Likes | Least satisfied | Gap | Unanimous | Fixed | Likes vs popularity',
'---|---|---:|---:|---:|---:|---:|---:|---:',...seeds,'',
'## By group size · seed 731, changes in points','',
'Intervals use paired group averages and a normal approximation. Small samples are exploratory. One group gives no interval.','',
'Cinema / nights | Size | Groups | Likes | Least satisfied | Gap | Approx. 95% interval for likes',
'---|---:|---:|---:|---:|---:|---:',...sizes,''];
writeFileSync('data/active-report.md',lines.join('\n'));
console.log(lines[6],seeds.join('\n'));
