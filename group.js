import { train, neuralProfile, personalized, adjust, calibrate, community } from './model.js';
import { modelInfo, movies } from './catalog.js';
import { encode,predictNext } from './sasrec.js';
const sequential=JSON.parse(readFileSync(new URL('./data/sasrec.json',import.meta.url)));
const movieIds=new Map(movies.map(m=>[m.id,m.movieLensId]));
export function swipeSequence(votes) {
  return Object.entries(votes).filter(([id,v])=>v!=='watched' && movieIds.get(id))
    .map(([id,v])=>[movieIds.get(id),Number(v==='like')]);
}
import { shortlist, languageBonus } from './retrieval.js';
import {readFileSync} from 'node:fs';
import {attention,context} from './attention.js';
const networks=JSON.parse(readFileSync(new URL('./data/attention.json',import.meta.url)));
const cohort=JSON.parse(readFileSync(new URL('./data/cohort.json',import.meta.url)));
export function cohortRate(movie) {
  const [likes,total]=cohort.items[movie.movieLensId] || [0,0];
  return (likes+40*community(movie))/(total+40);
}

export const mean = xs => xs.reduce((a,b)=>a+b,0)/xs.length;
export function aggregate(values, fair=true) {
  return fair ? .65*mean(values)+.35*Math.min(...values) : mean(values);
}

// A four-night neutral prior limits the impact of the first few ratings.
function successRates(history) {
  const {likes,count} = history.pair;
  return history.individual.map((person,i)=>((likes?.[person.memberId ?? i] || 0)+2)/(count+4));
}
export function fairnessWeights(history) {
  const raw = successRates(history).map(rate=>Math.exp(-3*rate));
  const sum = raw.reduce((a,b)=>a+b,0);
  return raw.map(w=>w/sum);
}

export function welfare(values,mode,weights) {
  if (mode==='average' || mode===false) return mean(values);
  if (mode==='nash' || mode==='combined') {
    return Math.exp(values.reduce((s,v,i)=>s+(weights?.[i] ?? 1/values.length)*Math.log(Math.max(1e-8,v)),0));
  }
  if (mode==='tracking') return .65*values.reduce((s,v,i)=>s+weights[i]*v,0)+.35*Math.min(...values);
  return aggregate(values);
}

export function rankGroup(rows, filters, history, mode='fair', observe) {
  const strategy=mode;
  if (['cohort','allCandidates','blend'].includes(strategy)) mode='combined';
  const calibration=mode==='calibrated'||mode==='hybrid';
  const states=mode==='sasrec'||mode==='hybrid'?history.individual.map(p=>encode(sequential,p.sequence || [])):null;
  if(calibration || states) mode='combined';
  const weights = ['tracking','combined'].includes(mode) ? fairnessWeights(history) : null;
  const learned=['attention','equitable'].includes(mode) ? networks[mode].params : null;
  const ctx=learned && context(successRates(history),history.pair.count);
  const scored = rows.map(({movie,scores,ratings,likes})=>{
    const prior=strategy==='blend'||strategy==='cohort'?cohortRate(movie):null;
    const reference=scores.map((s,i)=>{
      const p=personalized(movie,s,history.individual[i]);
      if(strategy==='cohort') return prior;
      if(strategy==='blend') return .5*p+.5*prior;
      const next=states && predictNext(sequential,states[i],movie.movieLensId);
      return next==null ? p : .7*p+.3*next;
    });
    const predicted=calibration?reference.map((p,i)=>calibrate(p,history.individual[i])):reference;
    if(observe) observe(predicted,ratings);
    const individual = predicted.map((s,i)=>likes?.[i] ? 1 : s);
    const base = learned ? attention(individual,ctx,learned).score : welfare(individual,mode,weights);
    const satisfaction = adjust(movie,false,base,history.pair.weights);
    return {movie,ratings,predicted,reference,individual,base,satisfaction,
      languageBonus: languageBonus(movie,filters)*2/filters.length};
  });
  if(strategy==='cohort') return scored.sort((a,b)=>b.reference[0]-a.reference[0]).slice(0,5);
  return shortlist(scored,5,'explore',strategy==='allCandidates'||strategy==='blend');
}

export function groupResults(room, pool) {
  const profiles = room.players.map(p=>{
    const profile = train(p.votes,p.preferences);
    return modelInfo.neuralFraction ? neuralProfile(p.votes,profile,modelInfo.neuralFraction) : profile;
  });
  const rows = pool.filter(m=>room.players.every(p=>!p.votes[m.id] || p.votes[m.id]==='like'))
    .map(movie=>({movie,scores:profiles.map(p=>p.predict(movie)),likes:room.players.map(p=>p.votes[movie.id]==='like')}));
  const history={...room.history,individual:room.history.individual.map((p,i)=>({...p,
    sequence:[...(p.sequence||[]),...swipeSequence(room.players[i].votes)]}))};
  return rankGroup(rows,room.players.map(p=>p.filters),history,room.strategy || 'fair').map(r=>({
    id:r.movie.id,score:Math.round(r.satisfaction*100),base:r.base,predicted:r.predicted,reference:r.reference
  }));
}
