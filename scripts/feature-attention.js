// One attention logit per metadata field from viewer-specific evidence.
const fields=['actor','director','theme','style'];
const zero=()=>[0,0,0,0];
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2]+a[3]*b[3];

export function fitFeatureAttention(training,vectors,prior){
  const movies=new Map();
  for(const [id,v] of vectors){
    movies.set(id,[...v].map(([term,value])=>[term,fields.indexOf(term.split(':')[0]),value*4]));
  }
  function blocks(a,b){
    const result=zero(), other=vectors.get(b);
    if(other)for(const [term,k,value] of movies.get(a)||[])result[k]+=value*(other.get(term)||0);
    return result;
  }
  // Cross-products of preference residuals for similar movies indicate
  // whether each field has predicted consistent reactions for this viewer.
  function evidence(history,lookup){
    const agree=zero(),support=zero();
    for(let i=1;i<history.length;i++)for(let j=0;j<i;j++){
      const a=history[i],b=history[j],sim=lookup(a.id,b.id);
      for(let k=0;k<4;k++){
        support[k]+=sim[k];
        agree[k]+=sim[k]*a.error*b.error;
      }
    }
    return fields.map((_,k)=>[4*agree[k]/(1+support[k]),Math.log1p(support[k])/4]);
  }
  // Shared four-unit tanh layer with learned field-specific biases.
  const hidden=fields.map((_,i)=>[.6*Math.cos(i),.6*Math.sin(i),...zero()]);
  const out=[.3,-.3,.3,-.3];
  function forward(x){
    const h=x.map(([a,b],k)=>hidden.map(w=>Math.tanh(w[0]*a+w[1]*b+w[k+2])));
    const exp=h.map(row=>Math.exp(dot(row,out)));
    const sum=exp.reduce((a,b)=>a+b);
    return {h,weights:exp.map(v=>v/sum)};
  }
  // Separate deterministic shuffle keeps the evaluation random stream intact.
  let seed=91;
  const examples=[];
  for(const history of training){
    const shuffled=history.slice();
    for(let i=shuffled.length-1;i>0;i--){
      const j=Math.floor((seed=seed*16807%2147483647)/2147483647*(i+1));
      [shuffled[i],shuffled[j]]=[shuffled[j],shuffled[i]];
    }
    const n=Math.min(shuffled.length-4,5+examples.length/4%26);
    const seen=shuffled.slice(0,n).map(([id,r])=>({id,error:Number(r>=4)-prior(id)}));
    const x=evidence(seen,blocks);
    for(const [id,r] of shuffled.slice(n,n+4)){
      const signals=zero();
      for(const event of seen){
        const sim=blocks(id,event.id);
        for(let k=0;k<4;k++)signals[k]+=.15*sim[k]*event.error;
      }
      examples.push({x,signals,target:Number(r>=4)-prior(id)});
    }
  }
  for(let epoch=0;epoch<5;epoch++)for(const {x,signals,target} of examples){
    const {h,weights}=forward(x);
    const prediction=dot(weights,signals);
    const grad=zero();
    for(let k=0;k<4;k++){
      const step=.08*(prediction-target)*weights[k]*(signals[k]-prediction);
      for(let j=0;j<4;j++){
        grad[j]+=step*h[k][j];
        const d=step*out[j]*(1-h[k][j]**2);
        hidden[j][0]-=d*x[k][0];
        hidden[j][1]-=d*x[k][1];
        hidden[j][2+k]-=d;
      }
    }
    for(let j=0;j<4;j++)out[j]-=grad[j];
  }
  const cache=new Map();
  function lookup(a,b){
    const key=Math.min(a,b)+':'+Math.max(a,b);
    if(!cache.has(key))cache.set(key,blocks(a,b));
    return cache.get(key);
  }
  return {
    examples:examples.length,
    weights:history=>forward(evidence(history,lookup)).weights,
    content:(a,b,weights)=>.15*dot(weights,lookup(a,b))
  };
}
