import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';

const rows=[],details=[],coverage=[],checks=[];
const attentive=process.argv.includes('--feature-attention');
const comparison=attentive?'[equal feature weights at the same budget](rich-report.md)':'[the same budget without metadata](variable-report.md)';
const fmt=x=>(100*x).toFixed(2).replace(/^-0\.00$/,'0.00');
for(const run of ['india-334-30','hindi-334-30','india-134-10','hindi-134-10']){
  const groups=[];
  for(const seed of [731,1729,4099]){
    const read=p=>JSON.parse(readFileSync('data/'+p+'-'+(seed===731?'':seed+'-')+run+'.json'));
    const a=read(attentive?'rich':'variable'),b=read(attentive?'feature-attention':'rich');
    assert.deepEqual(a.stats,b.stats);
    if(attentive){
      assert.deepEqual(a.coverage,b.coverage);
      assert.equal(b.examples,4*b.stats.trainUsers);
    }
    if(seed===731){
      const {movies,actor,director,theme,style}=b.coverage;
      coverage.push([run,movies,actor,director,theme,style].join(' | '));
    }
    for(const [size,r] of Object.entries(a.sizes)){
      const s=b.sizes[size];
      for(const k of ['groups','hindi','nights'])assert.equal(r[k],s[k]);
      if(r.groups)groups.push({seed,r,s});
    }
  }
  for(const seed of ['All',731,1729,4099]){
    const g=groups.filter(x=>seed==='All'||x.seed===seed);
    const n=g.reduce((sum,x)=>sum+x.r.groups,0);
    for(const [method,name] of Object.entries({five:5,active:12,twenty:20,thirty:30,adaptive:'Adaptive'})){
      const avg=(arm,k)=>g.reduce((sum,x)=>sum+x.r.groups*x[arm][method][k],0)/n;
      const metrics=['liked','worst','gap','fixed'];
      const changes=metrics.map(k=>avg('s',k)-avg('r',k));
      assert(changes.every(Number.isFinite));
      checks.push({run,name,seed,changes});
      (seed==='All'?rows:details).push([run,seed,n,name,...metrics.map(k=>fmt(avg('s',k))),...metrics.map(k=>fmt(avg('s',k)-avg('r',k)))].join(' | '));
    }
  }
}
const table=['Run | Seed | Groups | Swipes | Likes % | Worst % | Gap % | Fixed % | Δ likes | Δ worst | Δ gap | Δ fixed','---|---|---|---|---|---|---|---|---|---|---|---'];
const wins=([like,worst,gap])=>[like>1e-10,worst>1e-10,gap< -1e-10];
const consistency=checks.filter(c=>c.seed==='All').map(c=>{
  const seeds=checks.filter(x=>x.run===c.run && x.name===c.name && x.seed!=='All');
  assert.equal(seeds.length,3);
  const flags=seeds.map(x=>wins(x.changes));
  return [c.run,c.name,...[0,1,2].map(i=>flags.filter(f=>f[i]).length),
    flags.filter(f=>f.every(Boolean)).length,wins(c.changes).every(Boolean)?'Yes':'No'].join(' | ');
});
writeFileSync(attentive?'data/feature-attention-report.md':'data/rich-report.md',[attentive?'# Personalized feature attention':'# Film metadata replay','',
'Changes in percentage points against '+comparison+'. Higher likes and worst-member likes and smaller gaps are better. Fixed uses the final reserved panel. Same viewer groups, choice offsets and evaluation movies. Active questions and adaptive lengths may change. Each group instance counts equally. Reviewers recur across seeds and sizes. Hindi approximates Bollywood. Metadata is a snapshot and may reflect later audience descriptions.','',...table,...rows,
'','## Consistency across three seeds','',
'Counts use unrounded changes. The final column checks all three metrics after pooling groups, which can differ from the individual seeds. These counts are descriptive and do not establish statistical significance.','',
'Run | Swipes | Higher likes | Higher worst | Smaller gap | All three | All three pooled',
'---|---|---|---|---|---|---',...consistency,
'','## Rated titles with metadata','','Run | Titles | Actors | Directors | Themes | Style descriptors','---|---|---|---|---|---',...coverage,
'','## By seed','',...table,...details,''].join('\n'));
