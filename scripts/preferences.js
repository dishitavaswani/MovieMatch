import { writeFileSync } from 'node:fs';
import { accepts } from '../catalog.js';
import { replay, interval } from './choices.js';

const mean = xs => xs.reduce((a,b) => a+b,0)/xs.length;
const modes = ['plain','genres','language','both'];
export function comparePreferences(pairs) {
  let seed = 731;
  const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const sizes = Array(11).fill(0);
  const results = [];
  const original = [];
  const languages = {};
  for (const {a,b,pool} of pairs) {
    for (const p of [a,b]) {
      const key = p.filters.languages.join('+') || 'open';
      languages[key] = (languages[key] || 0)+1;
    }
    const time = m => Math.max(a.times.get(m),b.times.get(m));
    const ordered = [...pool].sort((x,y)=>time(x)-time(y)||x.movieLensId-y.movieLensId).slice(0,300);
    const decks = Object.fromEntries([...modes,'original'].map(k=>[k,[]]));
    for (let i=0;i<300;i+=10) {
      const movies = ordered.slice(i,i+10);
      const rows = movies.map(movie=>({
        movie, time: time(movies.at(-1))*1000,
        ratings: [a.later.get(movie),b.later.get(movie)],
        scores: [a.neural.predict(movie),b.neural.predict(movie)],
        plain: [a.plain.predict(movie),b.plain.predict(movie)]
      }));
      const eligible = rows.filter(r=>accepts(r.movie,a.filters)&&accepts(r.movie,b.filters));
      sizes[eligible.length]++;
      decks.original.push(rows);
      // Skip the same night in every matched arm, including its feedback.
      for (const mode of modes) {
        const source = mode==='both'||mode==='language' ? eligible : rows;
        decks[mode].push(eligible.length<5 ? [] : mode==='plain'||mode==='language'
          ? source.map(r=>({...r,scores:r.plain})) : source);
      }
    }
    const offsets = decks.original.map(random);
    const trials = Array.from({length:5},(_,run)=>{
      const ranks = offsets.map(x=>[.4,.65,.8,.9,1].findIndex(t=>(x+run/5)%1<t));
      const trial = {};
      for (const mode of modes) trial[mode]=replay(decks[mode],ranks,'explore');
      const full = decks.genres.every(n=>n.length) ? trial.genres : replay(decks.original,ranks,'explore');
      original.push(mean(full.slice(1).map(r=>r.chosen)));
      return trial;
    });
    results.push(trials);
  }
  const windows = [[2,10],[11,20],[21,30],[2,30]].map(([start,end])=>{
    const matched = results.filter(t=>t[0].both.slice(start-1,end).some(Boolean));
    const report = {start,end,pairs:matched.length};
    for (const metric of ['chosen','top','p5']) {
      const series = {};
      const stats = report[metric]={};
      for (const mode of modes) {
        series[mode]=matched.map(trials=>mean(trials.map(t=>
          mean(t[mode].slice(start-1,end).filter(Boolean).map(r=>r[metric])))));
        stats[mode]=mean(series[mode]);
      }
      for (const mode of modes.slice(0,3)) {
        stats['both_vs_'+mode]=interval(series.both.map((v,i)=>v-series[mode][i]));
      }
    }
    return report;
  });
  const report = {pairs:pairs.length,original:mean(original),languages,sizes,windows};
  writeFileSync('data/preference-results.json',JSON.stringify(report,null,2));
  console.log(report.original,sizes,windows.at(-1));
}
