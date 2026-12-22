// One-block SASRec for explicit ratings. Only the final causal query is
// needed when sampling one next-rating target at a time.
export const D=8, L=12;
const zero=()=>Array(D).fill(0);
const dot=(a,b)=>{let s=0;for(let i=0;i<D;i++) s+=a[i]*b[i];return s;};
function add(a,b,scale=1){for(let i=0;i<D;i++) a[i]+=scale*b[i];return a;}
function project(w,x) {
  const y=zero();
  for(let i=0;i<D;i++) for(let j=0;j<D;j++) y[i]+=w[i*D+j]*x[j];
  return y;
}
function norm(x) {
  const m=x.reduce((s,v)=>s+v,0)/D;
  const c=x.map(v=>v-m);
  const scale=1/Math.sqrt(dot(c,c)/D+1e-5);
  return {y:c.map(v=>v*scale),scale};
}
function normBack({y,scale},g) {
  const m=g.reduce((s,v)=>s+v,0)/D, corr=dot(g,y)/D;
  return g.map((v,i)=>scale*(v-m-y[i]*corr));
}
export function encode(net,events,cache=null){
  const tokens=events.slice(-L).filter(e=>net.items[e[0]]);
  if(!tokens.length) return null;
  const start=L-tokens.length;
  const x=tokens.map(([id,like],i)=>add(add(net.items[id].input.slice(),net.positions[start+i]),net.ratings[like]));
  const q=project(net.Q,x.at(-1));
  const keys=x.map(v=>project(net.K,v));
  const logits=keys.map(k=>dot(k,q)/Math.sqrt(D));
  const max=Math.max(...logits);
  const a=logits.map(v=>Math.exp(v-max));
  const sum=a.reduce((s,v)=>s+v,0);
  const pooled=zero();
  for(let i=0;i<a.length;i++) add(pooled,x[i],a[i]/=sum);
  const h=norm(add(project(net.V,pooled),x.at(-1)));
  const hidden=project(net.F,h.y).map(v=>Math.max(v,0));
  const out=norm(add(project(net.G,hidden),h.y));
  if(cache) Object.assign(cache,{tokens,start,x,q,keys,a,pooled,h,hidden,out});
  return out.y;
}
export function predictNext(net,state,id) {
  const item=net.items[id];
  if(!state || !item) return null;
  return 1/(1+Math.exp(-item.bias[0]-dot(state,item.output)));
}

// Accumulate gradients in a sparse map keyed by the parameter arrays.
export function trainExample(net,events,id,label,grads) {
  const c={};
  const state=encode(net,events,c);
  const p=predictNext(net,state,id);
  if(p===null) return null;
  const grad=w=>{
    if(!grads.has(w)) grads.set(w,Array(w.length).fill(0));
    return grads.get(w);
  };
  function back(w,x,g){
    const dw=grad(w),dx=zero();
    for(let i=0;i<D;i++) for(let j=0;j<D;j++) {
      dw[i*D+j]+=g[i]*x[j]; dx[j]+=g[i]*w[i*D+j];
    }
    return dx;
  }
  const {tokens,start,x,q,keys,a,pooled,h,hidden,out}=c;
  const item=net.items[id],d=p-label;
  grad(item.bias)[0]+=d;
  add(grad(item.output),state,d);
  const dy=normBack(out,add(zero(),item.output,d));
  const dh=back(net.G,hidden,dy).map((v,i)=>hidden[i]>0?v:0);
  const dz=normBack(h,add(dy,back(net.F,h.y,dh)));
  const ds=back(net.V,pooled,dz),dq=zero();
  const dx=x.map((v,i)=>{
    const dl=a[i]*(dot(ds,v)-dot(ds,pooled))/Math.sqrt(D);
    add(dq,keys[i],dl);
    return add(back(net.K,v,add(zero(),q,dl)),ds,a[i]);
  });
  add(dx.at(-1),add(dz,back(net.Q,x.at(-1),dq)));
  tokens.forEach(([key,like],i)=>{
    add(grad(net.items[key].input),dx[i]);
    add(grad(net.positions[start+i]),dx[i]);
    add(grad(net.ratings[like]),dx[i]);
  });
  return p;
}
