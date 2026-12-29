/** Stop when predictions on a training-only reference panel stabilize. */
export function stoppingRule(){
  let previous,stable=0;
  return (count,scores)=>{
    if(count>=30)return true;
    const top=scores.map((_,i)=>i).sort((i,j)=>scores[j]-scores[i]).slice(0,5);
    if(previous){
      const shift=scores.reduce((s,x,i)=>s+Math.abs(x-previous.scores[i]),0)/scores.length;
      const retained=top.filter(i=>previous.top.includes(i)).length;
      stable=shift<=.015 && retained>=4 ? stable+1 : 0;
    }
    previous={scores,top};
    return count>=5 && stable>=3;
  };
}
