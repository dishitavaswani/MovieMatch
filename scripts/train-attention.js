import {writeFileSync} from 'node:fs';
import {context,attention,softmax,backward,dimension} from '../attention.js';
import {newProfile,newPair,learnNight,snapshotProfiles,personalized} from '../model.js';

function randomSource(seed) {
  return ()=> (seed=seed*16807%2147483647)/2147483647;
}
function slates(users,initialize,groups,seed) {
  const random=randomSource(seed);
  const data=[];
  const sizes={};
  const counts=new Map();
  for(const p of users) for(const m of p.later.keys()) counts.set(m,(counts.get(m)||0)+1);
  const top=[...counts.keys()].sort((a,b)=>counts.get(b)-counts.get(a)).slice(0,400);
  for(const p of users) p.coverage=top.filter(m=>p.later.has(m)).length;
  users.sort((a,b)=>b.coverage-a.coverage);
  for(let g=0;g<groups;g++){
    const n=2+g%9;
    const limit=Math.max(25,Math.floor(users.length*2/n));
    const members=new Set();
    while(members.size<n) members.add(users[Math.floor(random()**1.5*limit)]);
    const group=[...members];
    const common=[...group[0].later.keys()].filter(m=>group.every(p=>p.later.has(m)));
    if(common.length<5) continue;
    for(const p of group) if(!p.neural) initialize(p);
    const rows=common.map(movie=>({movie,time:1000*Math.max(...group.map(p=>p.times.get(movie)))}))
      .sort((a,b)=>a.time-b.time);
    const people=group.map(()=>newProfile()), pair=newPair();
    const length=Math.min(10,Math.floor(common.length/2));
    for(let i=0;i<Math.min(300,rows.length-length+1);i+=length) {
      const completedAt=rows[i+length-1].time;
      const history=snapshotProfiles(people,pair,completedAt);
      const rates=people.map((_,j)=>((pair.likes[j]||0)+2)/(pair.count+4));
      const ctx=context(rates,pair.count);
      const choices=rows.slice(i,i+length).map(({movie})=>{
        const values=group.map((p,j)=>personalized(movie,p.neural.predict(movie),history.individual[j]));
        const ratings=group.map(p=>p.later.get(movie));
        return {movie,values,ratings};
      });
      data.push({ctx,options:choices.map(c=>({v:c.values,y:c.ratings.map(r=>Number(r>=4))}))});
      sizes[n]=(sizes[n]||0)+1;
      // One randomly watched film supplies history for the next training slate.
      const selected=choices[Math.floor(random()*length)];
      learnNight(people,pair,selected.movie,{ratings:selected.ratings,individual:selected.values,completedAt,base:.5,mutual:false});
    }
  }
  console.log('Slate counts',sizes);
  return {data,sizes};
}

// Listwise cross-entropy. The fairness target emphasizes likes from people
// with low prior success. No current rating enters the member encoder.
export function loss(sample,params,lambda,grad) {
  const {ctx,options}=sample;
  const priority=softmax(ctx.rates.map(r=>-6*r));
  const targets=softmax(options.map(({y})=>y.reduce((s,hit,i)=>
    s+hit*((1-lambda)/y.length+lambda*priority[i]),0)/.25));
  const cache=options.map(()=>[]);
  const output=options.map(({v},i)=>attention(v,ctx,params,grad?cache[i]:null));
  const predicted=softmax(output.map(x=>x.score/.15));
  if(grad) options.forEach(({v},i)=>backward(grad,params,v,cache[i],output[i],(predicted[i]-targets[i])/.15));
  return -targets.reduce((s,t,i)=>s+t*Math.log(predicted[i]),0);
}
function train(data,validation,lambda) {
  const random=randomSource(12345);
  const params=Array.from({length:dimension},()=>random()-.5);
  const order=data.map((_,i)=>i);
  const m=params.map(()=>0), v=params.map(()=>0);
  let step=0,best=null;
  for(let epoch=1;epoch<=6;epoch++){
    for(let k=order.length-1;k>0;k--){
      const j=Math.floor(random()*(k+1));
      [order[k],order[j]]=[order[j],order[k]];
    }
    for(let start=0;start<order.length;start+=64){
      const grad=params.map(()=>0);
      const end=Math.min(order.length,start+64);
      for(let i=start;i<end;i++) loss(data[order[i]],params,lambda,grad);
      step++;
      for(let k=0;k<dimension;k++){
        const g=grad[k]/(end-start)+.0001*params[k];
        m[k]=.9*m[k]+.1*g;
        v[k]=.999*v[k]+.001*g*g;
        params[k]-=.008*(m[k]/(1-.9**step))/(Math.sqrt(v[k]/(1-.999**step))+1e-8);
      }
    }
    const validationLoss=validation.reduce((s,x)=>s+loss(x,params,lambda),0)/validation.length;
    if(!Number.isFinite(validationLoss)) throw Error('Invalid loss');
    if(!best || validationLoss<best.validationLoss) best={lambda,epoch,validationLoss,params:[...params]};
    console.log(lambda,epoch,validationLoss);
  }
  return best;
}
export function fit(profiles,initialize) {
  const training=slates(profiles.slice(0,1500),initialize,1350,702);
  const valid=slates(profiles.slice(1500),initialize,225,801);
  const artifact={training:training.sizes,validation:valid.sizes};
  for(const [mode,lambda] of [['attention',0],['equitable',.5]]) artifact[mode]=train(training.data,valid.data,lambda);
  writeFileSync('data/attention.json',JSON.stringify(artifact,null,2));
}
