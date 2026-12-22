import {readFileSync,writeFileSync} from 'node:fs';
import {D,L,encode,predictNext,trainExample} from '../sasrec.js';
let seed=923;
const rand=()=> (seed=seed*16807%2147483647)/2147483647;
const sequences=JSON.parse(readFileSync('data/ml-32m/attention-training.json')).map(rows=>
  rows.sort((a,b)=>a[2]-b[2]).map(([id,r])=>[id,Number(r>=4)]));
const train=sequences.slice(0,1500),validation=sequences.slice(1500);
const init=(size=D,scale=.2)=>Array.from({length:size},()=>scale*(2*rand()-1));
const net={items:{},positions:Array.from({length:L},()=>init()),ratings:[init(),init()]};
for(const k of ['Q','K','V','F','G']) net[k]=init(D*D,.55);
const counts=new Map();
for(const seq of train) for(const [id,y] of seq){
  const stats=counts.get(id) || [0,0];
  stats[y]++; counts.set(id,stats);
}
for(const [id,[no,yes]] of counts) if(no+yes>=5)
  net.items[id]={input:init(),output:init(D,.04),bias:[Math.log((yes+4)/(no+4))]};
const states=new WeakMap();
function step(grads){
  for(const [w,g] of grads) {
    if(!states.has(w)) states.set(w,{m:g.map(()=>0),v:g.map(()=>0),t:0});
    const {m,v}=states.get(w),t=++states.get(w).t;
    const rate=.006*Math.sqrt(1-.999**t)/(1-.9**t);
    for(let i=0;i<w.length;i++){
      const d=g[i]/128;
      m[i]=.9*m[i]+.1*d;v[i]=.999*v[i]+.001*d*d;
      w[i]-=rate*m[i]/(Math.sqrt(v[i])+1e-8);
    }
  }
}
function example(seq,i){
  const [id,y]=seq[i];
  return [seq.slice(Math.max(i-L,0),i),id,y];
}
const held=validation.flatMap(seq=>Array.from({length:40},()=>example(seq,1+Math.floor(rand()*(seq.length-1)))));
let best=Infinity;
for(let epoch=0;epoch<=6;epoch++){
  if(epoch) for(let b=0;b<900;b++){
    const grads=new Map();
    for(let j=0;j<128;j++) {
      const seq=train[Math.floor(rand()*train.length)];
      trainExample(net,...example(seq,1+Math.floor(rand()*(seq.length-1))),grads);
    }
    step(grads);
  }
  let loss=0,n=0;
  for(const [events,id,y] of held){
    const p=predictNext(net,encode(net,events),id);
    if(p===null) continue;
    loss-=Math.log(y?p:1-p);n++;
  }
  console.log(epoch,n,loss/n);
  if(loss/n<best){
    best=loss/n;
    net.validation={epoch,loss:best,n};
    writeFileSync('data/sasrec.json',JSON.stringify(net,(_,v)=>typeof v==='number'?+v.toFixed(8):v));
  }
}
