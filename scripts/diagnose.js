import { writeFileSync } from 'node:fs';
import { modelInfo } from '../catalog.js';
import { adjust, groupScore, newProfile, newPair, snapshotProfiles, personalized, learnNight, community } from '../model.js';

function slates({a,b,pool}) {
  const time = movie => Math.max(a.times.get(movie), b.times.get(movie));
  const ordered = [...pool].sort((x,y) => time(x) - time(y) || x.movieLensId - y.movieLensId);
  return Array.from({length:30}, (_,i) => ordered.slice(i*10,i*10+10).map(movie => ({
    movie, scores: [a.neural.predict(movie), b.neural.predict(movie)],
    ratings: [a.later.get(movie), b.later.get(movie)], time: time(movie)*1000
  })));
}
const liked = row => Number(Math.min(...row.ratings) >= 4);
function replay(slates, order, score, collect, carry = false) {
  let backups = [];
  const people = [newProfile(),newProfile()];
  const pair = newPair();
  return order.map((index,night) => {
    const completedAt = slates[night][9].time;
    const history = snapshotProfiles(people,pair,completedAt);
    const fresh = carry === "fixed" ? slates[index].slice(0,10-backups.length) : slates[index];
    const candidates = [...fresh, ...backups].map(row => {
      const {movie,scores} = row;
      const individual = scores.map((value,i) => personalized(movie,value,history.individual[i]));
      const frozen = groupScore(movie,...scores,modelInfo.neuralWeights);
      const base = groupScore(movie,...individual,modelInfo.neuralWeights);
      const forecast = adjust(movie,false,base,history.pair.weights);
      const x = [1, forecast*3, frozen*3, community(movie)*3, Math.log1p(movie.ratingCount)/4,
        ((movie.year || 2000)-2000)/40, Math.abs(individual[0]-individual[1]), Math.min(...individual)];
      if (collect) collect.push([x,liked(row)]);
      return {...row, individual, frozen, base, score: score ? score(x) : forecast};
    });
    const rank = key => [...candidates].sort((a,b) => b[key]-a[key] || b.movie.ratingCount-a.movie.ratingCount || a.movie.title.localeCompare(b.movie.title));
    const ranked = rank('score');
    const pick = ranked[0];
    if (carry) {
      // Give unselected new titles one more night. Never recycle a pick.
      backups = ranked.filter(row => slates[index].some(item => item.movie === row.movie) && row !== pick).slice(0, 5);
    }
    const positives = candidates.filter(liked).length;
    learnNight(people,pair,pick.movie,{...pick,completedAt,mutual:false});
    return {rate: positives/candidates.length, possible:Number(positives>0), frozen:liked(rank('frozen')[0]),
      hit:liked(pick), p5:ranked.slice(0,5).filter(liked).length/5};
  });
}
function fit(samples) {
  const weights = samples[0][0].map(()=>0);
  for (let epoch=0;epoch<30;epoch++) {
    const step = 0.01/(epoch+1);
    for (const [x,y] of samples) {
      const error = y-1/(1+Math.exp(-dot(x,weights)));
      for(let i=0;i<x.length;i++) weights[i]+=step*(error*x[i]-0.0005*weights[i]);
    }
  }
  return weights;
}
const dot = (x,w) => x.reduce((sum,v,i)=>sum+v*w[i],0);
const mean = values => values.reduce((s,x)=>s+x,0)/values.length;
function summarize(rows) {
  return [[2,10],[11,20],[21,30],[2,30]].map(([start,end])=>{
    const window = rows.flatMap(series=>series.slice(start-1,end));
    const stats = {start,end};
    for(const key of Object.keys(window[0])) stats[key]=mean(window.map(row=>row[key]));
    stats.hitWhenPossible=stats.hit/stats.possible;
    return stats;
  });
}
export function diagnose(pairs) {
  const chronological = Array.from({length:30},(_,i)=>i);
  const samples=[];
  const ordered=[], shuffled=[], revised=[], expanded=[], fixedSize=[];
  let seed=3029;
  const random=()=> (seed=seed*16807%2147483647)/2147483647;
  let weights;
  for(const [i,pair] of pairs.entries()){
    const pools=slates(pair);
    const order=[...chronological];
    for(let k=29;k>0;k--){
      const j=Math.floor(random()*(k+1));
      [order[k],order[j]]=[order[j],order[k]];
    }
    ordered.push(replay(pools,chronological,null,i<550?samples:null));
    shuffled.push(replay(pools,order));
    if(i===549) weights=fit(samples);
    if(i>=550) fixedSize.push(replay(pools,chronological,null,null,"fixed"));
    if(i>=550) expanded.push(replay(pools,chronological,null,null,true));
    if(i>=550) revised.push(replay(pools,chronological,x=>dot(x,weights)));
  }
  const test=ordered.slice(550);
  const changes=revised.map((series,i)=>mean(series.slice(1).map((row,j)=>row.hit-test[i][j+1].hit)));
  const gain=mean(changes);
  const radius=1.96*Math.sqrt(mean(changes.map(x=>(x-gain)**2))/(changes.length-1));
  const carryChanges=expanded.map((series,i)=>mean(series.slice(1).map((row,j)=>row.hit-test[i][j+1].hit)));
  const carryGain=mean(carryChanges);
  const carryRadius=1.96*Math.sqrt(mean(carryChanges.map(x=>(x-carryGain)**2))/(carryChanges.length-1));
  const report={fixedSize:summarize(fixedSize),expanded:summarize(expanded),carryGain,carryInterval:[carryGain-carryRadius,carryGain+carryRadius],pairs:pairs.length, ordered:summarize(ordered),shuffled:summarize(shuffled),
    testPairs:test.length,original:summarize(test),revised:summarize(revised),weights,gain,interval:[gain-radius,gain+radius]};
  writeFileSync('data/diagnostics.json',JSON.stringify(report,null,2));
  console.log(report);
}
