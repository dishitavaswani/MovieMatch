// Shared member encoder with a group-conditioned query and normalized attention.
export const width=8, features=7, dimension=(features+1)*width;
export function softmax(xs) {
  const max=Math.max(...xs);
  const exps=xs.map(x=>Math.exp(x-max));
  const sum=exps.reduce((a,b)=>a+b,0);
  return exps.map(x=>x/sum);
}
export function context(rates,count) {
  return {rates,mean:rates.reduce((a,b)=>a+b,0)/rates.length,experience:count/(count+5)};
}
export function attention(values,ctx,params,cache) {
  const n=values.length;
  const avg=values.reduce((a,b)=>a+b,0)/n;
  const logits=values.map((p,i)=>{
    const x=[1,2*p-1,3*(p-avg),2*ctx.rates[i]-1,3*(ctx.rates[i]-ctx.mean),ctx.experience,n/10];
    const activations=cache?[]:null;
    let score=0;
    for(let j=0;j<width;j++){
      let z=0;
      for(let k=0;k<features;k++) z+=params[j*features+k]*x[k];
      const a=Math.tanh(z);
      if(cache) activations.push(a);
      score+=a*params[width*features+j];
    }
    if(cache) cache.push({x,activations});
    return score;
  });
  const weights=softmax(logits);
  return {weights,score:values.reduce((s,p,i)=>s+p*weights[i],0)};
}

// Gradient through the normalized attention pool and tanh member encoder.
export function backward(grad,params,values,cache,result,upstream) {
  cache.forEach(({x,activations},i)=>{
    const d=upstream*result.weights[i]*(values[i]-result.score);
    for(let j=0;j<width;j++){
      const a=activations[j];
      grad[width*features+j]+=d*a;
      const dz=d*params[width*features+j]*(1-a*a);
      for(let k=0;k<features;k++) grad[j*features+k]+=dz*x[k];
    }
  });
}
