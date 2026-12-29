import {writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {mean,rankGroup,swipeSequence} from '../group.js';
import {learnNight,newProfile,newPair,snapshotProfiles} from '../model.js';
import {interval} from './choices.js';

const neural=process.argv.includes('--attention');
const coverage=process.env.MM_COVERAGE;
const sequential=process.argv.includes('--sequential');
const carry=process.argv.includes('--carry');
const audit=process.argv.includes('--audit') || carry;
const experiment=audit || sequential || neural || process.argv.includes('--welfare');
const modes=audit?['combined','allCandidates','cohort','blend']:sequential?['combined','calibrated','sasrec','hybrid']:neural?['fair','combined','attention','equitable']:experiment?['fair','nash','tracking','combined']:['average','frozen','fair'];
const weights=[.4,.25,.15,.1,.1];
if(carry) modes.splice(1,3,'randomCarry','rankedCarry','blend');
if(coverage) modes.splice(0,modes.length,'combined','blend','carryBlend');
function metrics(ratings) {
  const likes=ratings.filter(r=>r>=4).length;
  return {liked:likes/ratings.length,majority:Number(likes>ratings.length/2),
    unanimous:Number(likes===ratings.length),lowest:Math.min(...ratings),stars:mean(ratings)};
}
function combine(xs,ws) {
  return Object.fromEntries(Object.keys(xs[0]).map(k=>[k,ws?
    xs.reduce((s,x,i)=>s+x[k]*ws[i],0):mean(xs.map(x=>x[k]))]));
}
export function trial(nights,probe,filters,ranks,mode,profiles) {
  const score=rows=>profiles?rows.map(row=>({...row,scores:profiles.map(p=>p.predict(row.movie.tmdbId))})):rows;
  const people=filters.map(f=>({...newProfile(),sequence:f.sequence})), group=newPair();
  const timeline=[];
  const fixed=[];
  const wins=filters.map(()=>0);
  let reserve=[],seed=1729;
  const policy=mode==='carryBlend'?'blend':carry && mode!=='blend'?'combined':mode;
  function test(history) {
    let squared=0,total=0;
    const picks=rankGroup(score(probe),filters,history,policy,sequential?(pred,labels)=>{
      pred.forEach((p,i)=>{squared+=(p-Number(labels[i]>=4))**2;total++;});
    }:undefined);
    const summary=combine(picks.map(p=>metrics(p.ratings)),weights);
    if(sequential) summary.brier=squared/total;
    fixed.push(summary);
  }
  for (const [i,night] of nights.entries()) {
    const completedAt=night.at(-1).time;
    const history=snapshotProfiles(people,group,completedAt);
    if ([0,10,20].includes(i)) test(history);
    const available=night.concat(reserve);
    const picks=rankGroup(score(available),filters,history,policy);
    const choice=picks[ranks[i]];
    if(mode==='carryBlend' || (carry && mode!=='combined')){
      const fresh=night.filter(r=>r.movie!==choice.movie);
      if(mode==='randomCarry'){
        reserve=[];
        while(reserve.length<4){
          seed=seed*16807%2147483647;
          reserve.push(...fresh.splice(Math.floor(seed/2147483647*fresh.length),1));
        }
      } else {
        reserve=rankGroup(fresh,filters,history,policy).slice(0,4)
          .map(p=>fresh.find(r=>r.movie===p.movie));
      }
    }
    choice.ratings.forEach((rating,j)=>wins[j]+=Number(rating>=4));
    const result=metrics(choice.ratings);
    if(audit){
      const rates=available.map(r=>metrics(r.ratings).liked).sort((a,b)=>b-a);
      result.random=mean(rates);
      result.perfect=weights.reduce((s,w,j)=>s+w*rates[j],0);
      result.anyUnanimous=Number(rates[0]===1);
      result.first=metrics(picks[0].ratings).liked;
      result.expected=weights.reduce((s,w,j)=>s+w*metrics(picks[j].ratings).liked,0);
    }
    timeline.push(result);
    profiles?.forEach((p,j)=>p.observe(choice.movie.tmdbId,Number(choice.ratings[j]>=4)));
    if (mode!=='frozen') learnNight(people,group,choice.movie,{...choice,completedAt,mutual:false});
  }
  test(snapshotProfiles(people,group,nights.at(-1).at(-1).time));
  const rates=wins.map(w=>w/nights.length);
  return {fixed,timeline,longTerm:{worst:Math.min(...rates),gap:Math.max(...rates)-Math.min(...rates)}};
}
function summarize(samples) {
  const report={groups:samples.length};
  for (const mode of modes) {
    const summarizeBy=fn=>combine(samples.map(group=>combine(group[mode].map(fn))));
    report[mode]={
      longTerm:summarizeBy(t=>t.longTerm),
      chronological:[[1,10],[10,20],[20,30],[1,30]].map(([a,b])=>summarizeBy(t=>combine(t.timeline.slice(a,b)))),
      fixed:[0,1,2,3].map(i=>summarizeBy(t=>t.fixed[i]))};
  }
  if(coverage) return report;
  if (experiment) {
    for (const mode of modes.slice(1)) for(const control of audit?(mode==='blend'?modes.slice(0,3):['combined']):sequential?(mode==='hybrid'?modes.slice(0,3):['combined']):neural && mode==='equitable'?['fair','combined','attention']:['fair']) {
      const delta=report[mode]['vs'+control[0].toUpperCase()+control.slice(1)]={};
      const diff=fn=>interval(samples.map(g=>mean(g[mode].map(fn))-mean(g[control].map(fn))));
      for(const key of ['worst','gap']) delta[key]=diff(t=>t.longTerm[key]);
      for(const key of Object.keys(report[control].fixed[0])) {
        if(key!=='brier') delta[key]=diff(t=>mean(t.timeline.slice(1).map(x=>x[key])));
        delta['fixed_'+key]=diff(t=>t.fixed[3][key]);
      }
    }
    return report;
  }
  for (const baseline of ['average','frozen']) {
    report[baseline+'Delta']={};
    for (const k of Object.keys(report.fair.fixed[0])) {
      const diff=fn=>interval(samples.map(g=>mean(g.fair.map(fn))-mean(g[baseline].map(fn))));
      report[baseline+'Delta'][k]={chronological:diff(t=>mean(t.timeline.slice(1).map(x=>x[k]))),fixed:diff(t=>t.fixed[3][k])};
    }
  }
  return report;
}
export function simulateGroups(profiles,initialize) {
  let seed=731;
  const random=()=> (seed=seed*16807%2147483647)/2147483647;
  const counts=new Map();
  for(const p of profiles) for(const m of p.later.keys()) counts.set(m,(counts.get(m)||0)+1);
  const popular=[...counts.keys()].sort((a,b)=>counts.get(b)-counts.get(a)).slice(0,600);
  for(const p of profiles) p.coverage=popular.filter(m=>p.later.has(m)).length;
  const sorted=[...profiles].sort((a,b)=>b.coverage-a.coverage);
  const results={};
  for(let size=10;size>=(coverage?3:2);size--) {
    let bollywood=0, added=0;
    const samples=[];
    const remaining=[...sorted];
    while(remaining.length>=size) {
      const members=[remaining.shift()];
      let pool=[...members[0].later.keys()];
      // Choose by title overlap only, never by rating values.
      while(members.length<size) {
        let best, shared=[];
        for(let i=0;i<Math.min(remaining.length,size>=5?20:3);i++) {
          const person=remaining[i];
          const common=pool.filter(m=>person.later.has(m));
          if(common.length>shared.length){best=i;shared=common;}
        }
        if(shared.length<310) break;
        members.push(remaining.splice(best,1)[0]);
        pool=shared;
      }
      if(members.length<size) {
        remaining.unshift(...members.slice(1));
        continue;
      }
      for(const p of members) if(!p.neural) initialize(p);
      const filters=members.map(p=>({...p.filters,languageMode:'preferred',sequence:sequential?swipeSequence(p.votes):undefined}));
      const rows=pool.map(movie=>({movie,time:1000*Math.max(...members.map(p=>p.times.get(movie)))}))
        .sort((a,b)=>a.time-b.time||a.movie.movieLensId-b.movie.movieLensId).slice(0,310)
        .map(r=>({...r,scores:members.map(p=>p.neural.predict(r.movie)),ratings:members.map(p=>p.later.get(r.movie))}));
      assert.equal(new Set(rows.map(r=>r.movie.movieLensId)).size,310);
      if(coverage) for(const {movie} of rows.slice(0,300)){
        bollywood+=Number(movie.cinema==='Bollywood');
        added+=Number(movie.id.startsWith('tmdb-') || movie.id.startsWith('tt'));
      }
      const nights=Array.from({length:30},(_,i)=>rows.slice(i*10,i*10+10));
      const offsets=nights.map(random);
      const draws=Array.from({length:5},(_,i)=>offsets.map(x=>[.4,.65,.8,.9,1].findIndex(b=>(x+i/5)%1<b)));
      samples.push(Object.fromEntries(modes.map(mode=>[mode,draws.map(ranks=>trial(nights,rows.slice(300),filters,ranks,mode))])));
    }
    assert.ok(samples.length>=2);
    results[size]=summarize(samples);
    console.log(size,samples.length,results[size][modes[0]].chronological[3].liked);
    if(coverage){
      Object.assign(results[size],{bollywood,added});
      writeFileSync('data/coverage-'+coverage+'.json',JSON.stringify(results,null,2));
      continue;
    }
    writeFileSync(carry?'data/carry-results.json':audit?'data/audit-results.json':sequential?'data/sequential-results.json':neural?'data/attention-results.json':experiment?'data/welfare-results.json':'data/group-results.json',JSON.stringify(results,null,2));
  }
}
