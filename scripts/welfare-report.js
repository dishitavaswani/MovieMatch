import { readFileSync, writeFileSync } from 'node:fs';
const neural=process.argv.includes('--attention');
const prefix=neural?'data/attention':'data/welfare';
const data=JSON.parse(readFileSync(prefix+'-results.json','utf8'));
const groups=Object.entries(data).filter(([n])=>Number(n)>=3);
const size=groups.reduce((s,[,g])=>s+g.groups,0);
const pct=v=>(v*100).toFixed(2);
const modes=neural?{fair:'Original',combined:'Nash + tracking',attention:'Attention',equitable:'Attention + fairness'}:
  {fair:'Original',nash:'Nash',tracking:'Tracking',combined:'Nash + tracking'};
const lines=[
  '# MovieLens 32M group fairness replay','',
  'Each group gets equal weight in the summary. The '+size+' groups of 3-10 include overlapping reviewers across sizes. Membership is disjoint within a size. Two-person results appear separately as a reference.','',
  '| Ranking | Members liking the pick | Least satisfied member | Best-to-worst gap | Unanimous likes | Fixed after 30 |',
  '| --- | ---: | ---: | ---: | ---: | ---: |'
];
for(const [mode,name] of Object.entries(modes)){
  const row=[x=>x.chronological[3].liked,x=>x.longTerm.worst,x=>x.longTerm.gap,x=>x.chronological[3].unanimous,x=>x.fixed[3].liked]
    .map(f=>pct(groups.reduce((s,[,g])=>s+g.groups*f(g[mode]),0)/size)+'%');
  lines.push('| '+[name,...row].join(' | ')+' |');
}
lines.push('','Member liking and unanimous likes use nights 2-30. The fixed pool uses rank-weighted expected member likes on ten held-out titles. For each 30-night run we compute each person’s share of choices rated at least four stars. The smallest share is the least satisfied member’s rate. The gap is the largest share minus the smallest. A smaller gap can reflect fewer likes from the most satisfied person.','',
  'Differences are percentage points relative to the original ranking unless the heading specifies another comparator. Brackets show approximate paired 95% intervals, averaging the five trials within each group first. These are exploratory comparisons without a multiple-testing adjustment. Small cohorts make intervals particularly uncertain.','');
const comparisons=Object.entries(modes).slice(1).map(([key,name])=>[key,name,'vsFair']);
if(neural) comparisons.unshift(['equitable','Attention + fairness versus Nash + tracking','vsCombined'],
  ['equitable','Attention + fairness versus attention alone','vsAttention']);
for(const [mode,name,delta] of comparisons){
  lines.push('## '+name,'','| People | Groups | Member likes | Least satisfied | Gap (lower is better) | Fixed after 30 |','| ---: | ---: | ---: | ---: | ---: | ---: |');
  for(const [n,g] of Object.entries(data)){
    const row=['liked','worst','gap','fixed_liked'].map(k=>{
      const {gain,low,high}=g[mode][delta][k];
      return pct(gain)+' ['+pct(low)+', '+pct(high)+']';
    });
    lines.push('| '+[n,g.groups,...row].join(' | ')+' |');
  }
  lines.push('');
}
writeFileSync(prefix+'-report.md',lines.join('\n'));
