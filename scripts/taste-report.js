import {readFileSync,writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const read=k=>JSON.parse(readFileSync('data/'+k+'.json'));
const fmt=x=>(x*100).toFixed(2);
const primary=[],sensitivity=[],detail=[],fairness=[];
let wins=0,pools=0,neuralWins=0;
for(const seed of [731,1729,4099]){
  for(const name of ['india-334-30','hindi-334-30','india-134-10','hindi-134-10']){
    const r=read('taste-'+(seed===731?'':seed+'-')+name);
    const sizes=Object.entries(r.sizes).filter(([,row])=>row.groups);
    const count=sizes.reduce((a,[,row])=>a+row.groups,0);
    const avg=(m,k='liked')=>sizes.reduce((a,[,row])=>a+row.groups*row[m][k],0)/count;
    const label=(name.startsWith('hindi')?'Bollywood':'Indian')+' / '+name.split('-')[2];
    const lift=avg('ensemble')-avg('popularity'), gain=avg('ensemble')-avg('india');
    pools++;wins+=Number(lift>0);neuralWins+=Number(gain>0);
    sensitivity.push([seed,label,count,fmt(avg('popularity')),fmt(avg('india')),fmt(avg('ensemble')),fmt(lift),fmt(gain)].join(' | '));
    if(seed!==731)continue;
    const old=read(name);
    assert.deepEqual(old.stats,r.stats);
    for(const [n,row] of sizes){
      for(const key of ['india','base','popularity']) assert.deepEqual(row[key],old.sizes[n][key]);
      const e=row.ensemble;
      detail.push([label,n,row.groups,fmt(e.liked-row.popularity.liked),e.wins+'/'+(row.groups-e.wins-e.losses)+'/'+e.losses,e.delta?fmt(e.delta.low)+' to '+fmt(e.delta.high):'—'].join(' | '));
    }
    primary.push([label,count,...['popularity','india','prior','personal','ensemble'].map(m=>fmt(avg(m))),fmt(lift),fmt(gain)].join(' | '));
    for(const m of ['popularity','india','ensemble'])fairness.push([label,m,...['worst','gap','unanimous','fixed'].map(k=>fmt(avg(m,k)))].join(' | '));
  }
}
const lines=['# Personalization on Indian cinema','',
'The 50/50 ensemble beat local popularity in '+wins+' of '+pools+' pooled comparisons and the previous neural policy in '+neuralWins+'. These reuse reviewers and are sensitivity checks, not independent replications. No live change.','',
'## Original matched replays (seed 731)','',
'Member like rates in percent. Differences in percentage points are calculated before rounding. Each group counts once. All original control metrics were checked against the saved [Indian runs](india-report.md).','',
'Cinema / nights | Groups | Popularity | Previous neural | Activity prior | Personal | Ensemble | vs popularity | vs previous',
'---|---:|---:|---:|---:|---:|---:|---:|---:',...primary,'',
'The activity prior weights movie like rates toward frequent training reviewers, capped at five, and shrinks toward standard popularity with 30 pseudo-observations. Personal adds correlations of star ratings after subtracting reviewer averages and residual film averages. Correlations are shrunk for sparse overlap. Each viewer starts with their own 12 binary swipes and learns only from their own four-star outcome on each selected movie. The ensemble averages this prediction and the previous neural score. All policies retain the same downstream profile updates, Nash tracking and diversity ranking.','',
'The personal method was evaluated first. The ensemble was added after inspecting the original seed. Alternate seeds change the synthetic order, group composition and choice draws. Letterboxd lacks rating timestamps. The 10-night arms have a different history cutoff and training cohort.','',
'## Sensitivity to ordering','',
'Seed | Cinema / nights | Groups | Popularity | Previous | Ensemble | vs popularity | vs previous',
'---|---|---:|---:|---:|---:|---:|---:',...sensitivity,'',
'## Group sizes on the original seed','',
'Paired intervals are approximate and unreliable for small samples. W/T/L counts compare each group’s average over five matched trajectories against popularity.','',
'Cinema / nights | Size | Groups | Gain pp | W/T/L | Approx. 95% interval pp',
'---|---:|---:|---:|---|---:',...detail,'',
'## Fairness and held-out probe on the original seed','',
'Cinema / nights | Model | Least satisfied % | Gap pp | Unanimity % | Fixed probe %',
'---|---|---:|---:|---:|---:',...fairness,''];
writeFileSync('data/taste-report.md',lines.join('\n'));
console.log(lines.slice(0,13).join('\n'));
