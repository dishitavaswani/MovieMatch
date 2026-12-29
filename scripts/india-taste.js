/** Shrunk item correlations from training reviewers' residual star ratings. */
import {similarity} from './film-features.js';
import {fitFeatureAttention} from './feature-attention.js';
export function fitTaste(histories,vectors,personalize=false) {
  const items=new Map();
  for(const history of histories){
    const avg=history.reduce((s,[,r])=>s+r,0)/history.length;
    for(const [id,r] of history){
      if(!items.has(id)) items.set(id,{n:0,stars:0,likes:0,w:0,weighted:0,rows:new Map()});
      const m=items.get(id);
      m.stars+=r-avg;
      m.n++;
      m.likes+=Number(r>=4);
      // Emphasize frequent reviewers, with a cap on any single contribution.
      const weight=Math.min(5,history.length/30);
      m.w+=weight;
      m.weighted+=weight*Number(r>=4);
    }
  }
  histories.forEach((history,u)=>{
    const avg=history.reduce((s,[,r])=>s+r,0)/history.length;
    for(const [id,r] of history){
      const m=items.get(id);
      m.rows.set(u,r-avg-m.stars/m.n);
    }
  });
  const cache=new Map();
  function correlation(a,b){
    const key=a<b?a+':'+b:b+':'+a;
    if(cache.has(key))return cache.get(key);
    let x=items.get(a)?.rows,y=items.get(b)?.rows;
    const content=vectors && !personalize ? .15*similarity(vectors.get(a),vectors.get(b)) : 0;
    if(!x||!y)return content;
    if(x.size>y.size)[x,y]=[y,x];
    let dot=0,xx=0,yy=0,n=0;
    for(const [u,v] of x){
      const z=y.get(u);
      if(z===undefined)continue;
      dot+=v*z;xx+=v*v;yy+=z*z;n++;
    }
    const c=Math.min(1,dot/Math.sqrt((xx+30)*(yy+30))+content);
    cache.set(key,c);
    return c;
  }
  function prior(id){
    const m=items.get(id);
    if(!m)return .5;
    const p=(m.likes+5)/(m.n+10);
    return (m.weighted+30*p)/(m.w+30);
  }
  const attention=personalize?fitFeatureAttention(histories,vectors,prior):null;
  function profile(swipes){
    const history=[];
    let weights;
    function affinity(a,b){
      const base=correlation(a,b);
      if(!attention)return base;
      weights??=attention.weights(history);
      return Math.min(1,base+attention.content(a,b,weights));
    }
    function observe(id,y){
      weights=undefined;
      history.push({id,error:y-prior(id)});
    }
    for(const [id,y] of swipes)observe(id,y);
    return {observe,affinity,predict(id){
      const p=prior(id);
      let adjust=0,variance=0;
      for(const event of history){
        const c=affinity(id,event.id);
        adjust+=c*event.error;
        variance+=c*c;
      }
      return Math.max(.01,Math.min(.99,p+.65*adjust/(1+variance)));
    }};
  }
  // Expected squared change to other predictions after a binary response.
  // Only the opening slate and already revealed votes are available here.
  function query(candidates,swipes){
    const viewer=profile(swipes);
    let best,highest=-Infinity;
    for(const id of candidates){
      const p=viewer.predict(id);
      let impact=0;
      for(const other of candidates){
        if(other!==id) impact+=viewer.affinity(id,other)**2;
      }
      const redundancy=swipes.reduce((s,[seen])=>s+viewer.affinity(id,seen)**2,0);
      const score=p*(1-p)*(.01+impact)/(1+redundancy);
      if(score>highest){best=id;highest=score;}
    }
    return best;
  }
  return {prior,profile,query,examples:attention?.examples};
}
