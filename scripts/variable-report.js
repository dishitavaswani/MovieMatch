import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';

const metrics=['liked','worst','gap','unanimous','fixed'];
const methods={five:5,active:12,twenty:20,thirty:30,adaptive:'Adaptive'};
const fmt=x=>(100*x).toFixed(2);
const summary=[],detail=[],lengths=[];
for(const run of ['india-334-30','hindi-334-30','india-134-10','hindi-134-10']){
  const label=(run.startsWith('india')?'Indian':'Hindi')+' / '+run.split('-')[2];
  const pooled=[];
  for(const seed of [731,1729,4099]){
    const read=prefix=>JSON.parse(readFileSync('data/'+prefix+'-'+(seed===731?'':seed+'-')+run+'.json'));
    const data=read('variable'),old=read('active');
    assert.deepEqual(data.stats,old.stats);
    for(const [size,r] of Object.entries(data.sizes)){
      const control=old.sizes[size];
      for(const k of ['groups','nights','hindi'])assert.equal(r[k],control[k]);
      if(!r.groups)continue;
      for(const k of metrics)assert.equal(r.active[k],control.active[k]);
      assert.equal(r.lengths.reduce((a,b)=>a+b),size*r.groups);
      for(const key of Object.keys(methods)){
        if(r[key].delta)assert(Number.isFinite(r[key].delta.gain));
      }
      pooled.push({...r,seed});
    }
  }
  for(const seed of ['All',731,1729,4099]){
    const rows=pooled.filter(r=>seed==='All'||seed===r.seed);
    const count=rows.reduce((s,r)=>s+r.groups,0);
    const hist=Array.from({length:31},(_,i)=>rows.reduce((s,r)=>s+r.lengths[i],0));
    const seats=hist.reduce((a,b)=>a+b);
    const mean=hist.reduce((s,n,i)=>s+n*i,0)/seats;
    if(seed==='All')lengths.push([label,seats,mean.toFixed(2),...[[5,5],[6,11],[12,12],[13,29],[30,30]].map(([a,b])=>hist.slice(a,b+1).reduce((x,y)=>x+y))].join(' | '));
    const avg=(method,k)=>rows.reduce((s,r)=>s+r.groups*r[method][k],0)/count;
    for(const [key,name] of Object.entries(methods)){
      const values=metrics.map(k=>fmt(avg(key,k)));
      const delta=metrics.slice(0,3).map(k=>fmt(avg(key,k)-avg('active',k)));
      (seed==='All'?summary:detail).push([label,seed,count,name,...values,...delta].join(' | '));
    }
  }
}
const table=rows=>['Cinema / nights | Seed | Groups | Swipes | Like % | Worst % | Gap % | Unanimous % | Fixed % | Like change | Worst change | Gap change',
'---|---|---|---|---|---|---|---|---|---|---|---',...rows].join('\n');
writeFileSync('data/variable-report.md',[
  '# Opening swipe budgets and adaptive stopping',
  'Offline Letterboxd replay. Hindi-language films approximate Bollywood and overlap the Indian set. Each group instance gets equal weight. Seeds and sizes can reuse viewers, so these are descriptive comparisons. Changes are percentage points against the same 12-swipe active control, verified exactly against the saved runs.',
  'Like measures individual ratings of 4+ on nights 2 onward. Unanimous requires everyone to like the choice. Worst is the lowest member like rate across all nights. A smaller best-to-worst gap is fairer. Fixed measures final expected likes on the reserved ten movies.',
  table(summary),
  '## Adaptive stops by viewer slot',
  ['Cinema / nights | Slots | Mean | 5 | 6-11 | 12 | 13-29 | 30','---|---|---|---|---|---|---|---',...lengths].join('\n'),
  '## Seed breakdown',table(detail),
  'Ratings lack timestamps. The original cohort screen requires four likes in the first 24 cards, even for short budgets. Only queried feedback enters learning. Extra cards exclude all nightly and fixed titles. Five simulated top-five choice paths use identical random offsets across policies. See [architecture](../docs/Architecture.md) for the stopping rule.'
].join('\n\n')+'\n');
