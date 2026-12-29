import {stoppingRule} from './stopping.js';
import {fitTaste} from './india-taste.js';
import {writeFileSync,createReadStream} from 'node:fs';
import {createInterface} from 'node:readline';
import assert from 'node:assert/strict';
import {fitNeural} from './neural-core.js';


process.env.MM_COVERAGE='after';
process.env.MOVIEMATCH_NEURAL='./data/ml-32m/replay-model.json';
process.env.MOVIEMATCH_CONTENT_PATH='./data/ml-32m/replay-content.json';
process.env.MOVIEMATCH_MODEL='data/ml-32m/replay-catalog.json';
const {movies,languages}=await import('../catalog.js');
const {train,neuralProfile,nextDiscovery}=await import('../model.js');
const {interval}=await import('./choices.js');
const {trial}=await import('./groups.js');
const films=new Map(movies.filter(m=>m.tmdbId).map(m=>[m.tmdbId,m]));
const mean=a=>a.reduce((s,v)=>s+v,0)/a.length;
const initialSeed=Number(process.env.INDIA_SEED || 731);
let seed=initialSeed;
const random=()=> (seed=seed*16807%2147483647)/2147483647;
const histories=new Map();
const hindiOnly=process.argv.includes('--hindi');
const nights=Number(process.argv[3]||30);
const minimum=Number(process.argv[2]||334);
assert(nights>=2 && nights<=30 && Number.isInteger(nights) && minimum>=34+10*nights);
const run=(hindiOnly?'hindi':'india')+'-'+minimum+'-'+nights;
let total=0,hindi=0;
for await(const line of createInterface({input:createReadStream('.data/indian-ratings.csv'),crlfDelay:Infinity})){
  const [user,id,rating]=line.split(',').map(Number);
  assert(films.has(id) && rating>=.5 && rating<=5);
  if(hindiOnly && films.get(id).language!=='hi')continue;
  if(!histories.has(user)) histories.set(user,[]);
  histories.get(user).push([id,rating]);
  total++;hindi+=Number(films.get(id).language==='hi');
}
// Hold out high-coverage reviewers by history length only, before model fitting.
// A random permutation substitutes for unavailable timestamps.
const test=[],training=[];
for(const history of histories.values()){
  if(history.length<minimum){
    if(history.length>=13) training.push(history);
    continue;
  }
  for(let i=history.length-1;i>0;i--){
    const j=Math.floor(random()*(i+1));
    [history[i],history[j]]=[history[j],history[i]];
  }
  const cards=history.slice(0,24);
  if(cards.filter(([,r])=>r>=4).length<4) continue;
  const later=new Map(history.slice(24).map(([id,r],i)=>[id,[r,i]]));
  test.push({cards,later});
}
const ids=new Map(),starts=[0],records=new Int32Array(total);
const rates=new Map();
let used=0,trainHindi=0;
for(const history of training){
  for(const [id,r] of history){
    if(!ids.has(id)) ids.set(id,ids.size+1);
    if(!rates.has(id)) rates.set(id,[5,10]);
    const rate=rates.get(id);
    rate[0]+=Number(r>=4);
    rate[1]++;
    records[used++]=ids.get(id)*(r>=4?1:-1);
    trainHindi+=Number(films.get(id).language==='hi');
  }
  starts.push(used);
}
const stats={total,hindi,users:histories.size,minimum,test:test.length,trainUsers:training.length,used,trainHindi,items:ids.size};
console.log(stats);
assert(training.length>0);
const checkpoint=fitNeural({records,used,starts,ids,exportIds:ids});
const attentive=process.argv.includes('--feature-attention');
const rich=attentive || process.argv.includes('--rich');
const variable=rich || process.argv.includes('--variable');
const active=variable || process.argv.includes('--active');
if(!active)writeFileSync('.data/'+run+'-model.json',JSON.stringify(checkpoint));
const {items,width}=checkpoint;
const features=rich?await (await import('./film-features.js')).loadFeatures(new Set([...histories.values()].flatMap(h=>h.map(([id])=>id)))):null;
const taste=fitTaste(training,features?.vectors,attentive);
const panel=[...rates.keys()].sort((a,b)=>rates.get(b)[1]-rates.get(a)[1]).slice(0,40);
const policies=variable?['active','five','twenty','thirty','adaptive']:active?['ensemble','active']:['base','india','popularity','prior','personal','ensemble'];
function init(person,ask=false,limit=12,extra=[]){
  if(person.predict) return;
  const cards=person.cards.map(([id])=>films.get(id));
  const labels=new Map(person.cards.map(([id,r])=>[films.get(id).id,r>=4?'like':'pass']));
  const liked=cards.slice(0,2).filter(m=>labels.get(m.id)==='like');
  const seeds=[...new Set(liked.flatMap(m=>m.genres))].slice(0,4);
  person.filters={languages:[...new Set(liked.map(m=>m.language).filter(l=>languages[l]))],languageMode:'preferred'};
  const reserved=cards.slice(0,12).filter((_,i)=>i%2).map(m=>m.id);
  person.swipes=[];
  const votes={},hidden=new Float64Array(width);
  let count=0;
  for(let i=0;i<limit;i++){
    let m=cards[i];
    if(i>=12){
      const ids=cards.filter(c=>!votes[c.id]).map(c=>c.tmdbId).concat(extra.filter(id=>!votes[films.get(id).id]));
      m=films.get(taste.query(ids,person.swipes));
    }else if(i && !(i%2)){
      if(ask){
        const candidates=cards.filter(c=>!votes[c.id] && !reserved.includes(c.id));
        const id=taste.query(candidates.map(c=>c.tmdbId),person.swipes);
        m=candidates.find(c=>c.tmdbId===id);
      }else m=nextDiscovery(votes,seeds,reserved,cards);
    }
    if(!labels.has(m.id)) labels.set(m.id,person.later.get(m.tmdbId)[0]>=4?'like':'pass');
    votes[m.id]=labels.get(m.id);
    person.swipes.push([m.tmdbId,Number(votes[m.id]==='like')]);
    const vec=items[m.tmdbId]?.[votes[m.id]==='like'?'input':'pass'];
    if(vec){count++;vec.forEach((v,j)=>hidden[j]+=v)}
  }
  assert.equal(Object.keys(votes).length,limit);
  const model=neuralProfile(votes,train(votes,seeds),.75);
  const h=hidden.map(v=>Math.tanh(v/Math.sqrt(count||1)));
  person.predict=m=>{
    const base=model.predict(m),item=items[m.tmdbId];
    const [likes,n]=rates.get(m.tmdbId)||[5,10];
    if(!item||!count) return [base,base,likes/n];
    const p=1/(1+Math.exp(-item.bias-item.output.reduce((a,v,j)=>a+v*h[j],0)));
    return [base,.25*base+.75*p,likes/n];
  };
}
const freq=new Map();
for(const p of test) for(const id of p.later.keys()) freq.set(id,(freq.get(id)||0)+1);
const popular=[...freq.keys()].sort((a,b)=>freq.get(b)-freq.get(a)).slice(0,600);
for(const p of test)p.coverage=popular.filter(id=>p.later.has(id)).length;
test.sort((a,b)=>b.coverage-a.coverage);
const output={stats,sizes:{}};
if(rich)output.coverage=features.coverage;
if(attentive)output.examples=taste.examples;
const metrics=['liked','worst','gap','unanimous','fixed'];
function simulate(group,pool,nights){
  for(const person of group){
    init(person);
    if(active && !person.active){
      person.active={cards:person.cards};
      init(person.active,true);
    }
  }
  assert.equal(new Set(group).size,group.length);
  assert(pool.length>=nights*10+10);
  const filters=group.map(p=>p.filters);
  const rows=pool.map(id=>({movie:films.get(id),time:Math.max(...group.map(p=>p.later.get(id)[1]))*86400000,
    ratings:group.map(p=>p.later.get(id)[0])})).sort((a,b)=>a.time-b.time||a.movie.tmdbId-b.movie.tmdbId).slice(0,nights*10+10);
  const budgets={};
  if(variable){
    const excluded=new Set(rows.map(r=>r.movie.tmdbId));
    for(const key of policies)budgets[key]=[];
    for(const p of group){
      const extra=[...p.later.keys()].filter(id=>!excluded.has(id)).slice(0,12);
      assert.ok(extra.length>=6,'Insufficient non-evaluation cards');
      const get=n=>{
        if(n===12)return p.active;
        const v={cards:p.cards,later:p.later};
        init(v,true,n,extra);
        return v;
      };
      const full=get(30);
      assert.deepEqual(full.swipes.slice(0,12),p.active.swipes);
      assert(full.swipes.every(([id])=>!excluded.has(id)));
      const stop=stoppingRule();
      let n=2;
      for(;n<=30;n++){
        const profile=taste.profile(full.swipes.slice(0,n));
        if(stop(n,panel.map(id=>profile.predict(id))))break;
      }
      const viewers={five:get(5),active:p.active,twenty:get(20),thirty:full,adaptive:get(n)};
      for(const key of policies){
        const v=viewers[key];
        assert.deepEqual(v.swipes,full.swipes.slice(0,v.swipes.length));
        budgets[key].push(v);
      }
    }
  }
  const offsets=Array.from({length:nights},random);
  const scores=rows.map(r=>group.map(p=>p.predict(r.movie)));
  const result={hindi:rows.slice(0,-10).filter(r=>r.movie.language==='hi').length};
  for(const [j,key] of policies.entries()){
    const data=rows.map((r,i)=>({...r,scores:scores[i].map(s=>key==='prior'?taste.prior(r.movie.tmdbId):s[j])}));
    const blocks=Array.from({length:nights},(_,i)=>data.slice(i*10,i*10+10));
    const trials=Array.from({length:5},(_,i)=>{
      const ranks=offsets.map(x=>[.4,.65,.8,.9,1].findIndex(b=>(x+i/5)%1<b));
      const viewers=variable?budgets[key]:key==='active'?group.map(p=>p.active):group;
      const t=trial(blocks,data.slice(-10),filters,ranks,'combined',variable||['personal','ensemble','active'].includes(key)?viewers.map(p=>{
        const profile=taste.profile(p.swipes);
        if(key==='personal')return profile;
        return {observe:profile.observe,predict:id=>(profile.predict(id)+p.predict(films.get(id))[1])/2};
      }):undefined);
      const chronological=t.timeline.slice(1);
      return {...t.longTerm,liked:mean(chronological.map(r=>r.liked)),unanimous:mean(chronological.map(r=>r.unanimous)),fixed:t.fixed.at(-1).liked};
    });
    result[key]=Object.fromEntries(metrics.map(k=>[k,mean(trials.map(t=>t[k]))]));
  }
  if(variable)result.lengths=budgets.adaptive.map(v=>v.swipes.length);
  return result;
}
for(const size of [3,4,5,6,7,8,9,10]){
  const results=[];
  const required=nights*10+10;
  const remaining=test.filter(p=>p.later.size>=required);
  let best=0;
  while(remaining.length>=size){
    const group=[remaining.shift()];
    let pool=[...group[0].later.keys()];
    while(group.length<size){
      let idx=0,common=[];
      for(let i=0;i<Math.min(remaining.length,80);i++){
        const overlap=pool.filter(id=>remaining[i].later.has(id));
        if(overlap.length>common.length){idx=i;common=overlap}
      }
      if(group.length===size-1)best=Math.max(best,common.length);
      if(common.length<required)break;
      group.push(remaining.splice(idx,1)[0]);pool=common;
    }
    if(group.length===size)results.push(simulate(group,pool,nights));
    else remaining.unshift(...group.slice(1));
  }
  const row={groups:results.length,best,nights};
  if(results.length){
    row.hindi=results.reduce((s,r)=>s+r.hindi,0);
    for(const mode of policies)row[mode]=Object.fromEntries(metrics.map(k=>[k,mean(results.map(r=>r[mode][k]))]));
    if(variable){
      row.lengths=Array(31).fill(0);
      for(const r of results)for(const n of r.lengths)row.lengths[n]++;
    }
    for(const method of variable?policies.slice(1):active?['active']:['personal','ensemble']){
      const differences=results.map(r=>r[method].liked-(variable?r.active:active?r.ensemble:r.popularity).liked);
      assert(differences.every(Number.isFinite));
      row[method].wins=differences.filter(d=>d>1e-10).length;
      row[method].losses=differences.filter(d=>d< -1e-10).length;
      if(results.length>1) row[method].delta=interval(differences);
    }
    if(!active && results.length>1)row.paired=interval(results.map(r=>r.india.liked-r.base.liked));
  }
  output.sizes[size]=row;
  console.log(size,row.groups,row.best,row[policies[0]]?.liked,row[policies[1]]?.liked);
}
writeFileSync((attentive?'data/feature-attention-':rich?'data/rich-':variable?'data/variable-':active?'data/active-':'data/taste-')+(initialSeed===731?'':initialSeed+'-')+run+'.json',JSON.stringify(output,null,2));
