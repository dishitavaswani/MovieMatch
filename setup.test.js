import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { movies, languages, accepts } from './catalog.js';
import { suggestions, highlightOverlap, preferenceChanges } from './public/preferences.js';
import { aggregate, welfare, fairnessWeights, cohortRate, rankGroup } from './group.js';
import { newProfile, newPair, snapshotProfiles, learnNight } from './model.js';

test('Nash uses the geometric mean and gives underserved members a larger voice',()=>{
  const players=['A','B','C'].map(id=>newProfile(id));
  const group=newPair();
  const first=snapshotProfiles(players,group,0);
  const initial=fairnessWeights(first);
  assert.deepEqual(initial,[1/3,1/3,1/3]);
  assert.ok(Math.abs(welfare([1,.5,.25],'nash')-.5)<1e-10);
  assert.ok(welfare([0,.5,.5],'nash')<.01);
  learnNight(players,group,movies[0],{completedAt:1,ratings:[5,1,4],individual:[.5,.5,.5],base:.5,mutual:false});
  const weights=fairnessWeights(snapshotProfiles([players[1],players[0],players[2]],group,2));
  assert.ok(weights[0]>weights[1] && weights[1]===weights[2]);
  assert.ok(welfare([.9,.5,.5],'combined',weights)>welfare([.5,.9,.5],'combined',weights));
  assert.deepEqual(fairnessWeights(first),initial);
});
import { retrieve } from './retrieval.js';

test('group ranking prefers a balanced tie and retrieves candidates from every seat',()=>{
  assert.ok(aggregate([.6,.6,.6]) > aggregate([.9,.9,0]));
  assert.equal(aggregate([.9,.9,0],false),.6);
  const rows = Array.from({length:10},(_,i)=>({
    movie:{title:String(i)},individual:Array.from({length:10},(_,j)=>Number(i===j))
  }));
  assert.equal(retrieve(rows,1).length,10);
});

test('partner changes ignore order and disappear when reverted', () => {
  const saved = {languages:['hi','en'],cinemas:['Hollywood'],genres:['Comedy'],languageMode:'required'};
  const current = {languages:['en','ta'],cinemas:[],languageMode:'preferred'};
  assert.deepEqual(preferenceChanges(null,current,[]),[]);
  assert.deepEqual(preferenceChanges(saved,current,['Drama']),[
    {key:'languages',value:'ta',kind:'added'},
    {key:'languages',value:'hi',kind:'removed'},
    {key:'cinemas',value:'Hollywood',kind:'removed'},
    {key:'genres',value:'Drama',kind:'added'},
    {key:'genres',value:'Comedy',kind:'removed'},
    {key:'languageMode',from:'required',value:'preferred',kind:'changed'}
  ]);
  assert.deepEqual(preferenceChanges(saved,{...saved,languages:['en','hi']},saved.genres),[]);
});

test('live overlap tracks edits from either player, including while waiting', () => {
  const status = {textContent:''};
  const controls = [['languages','hi'],['cinemas','Bollywood'],['genres','Comedy'],['genres','Drama']]
    .map(([name,value],i) => ({ name,value,checked:i!==3,disabled:i===0,
      parentElement:{classList:{toggle(key,on){ this[key]=on; }}} }));
  const form = {querySelectorAll:()=>controls,querySelector:()=>status};
  const flags = () => controls.map(c=>c.parentElement.classList['shared-choice']);
  const partnerOnly = () => controls.map(c=>c.parentElement.classList['partner-choice']);
  controls[0].checked=false;
  highlightOverlap(form,{languages:['hi'],cinemas:[]},[]);
  assert.deepEqual(partnerOnly(),[true,false,false,false]);
  assert.equal(controls[0].checked,false);
  controls[0].checked=true;
  highlightOverlap(form,{languages:['hi'],cinemas:['Bollywood']},['Drama','Comedy']);
  assert.deepEqual(flags(),[true,true,true,false]);
  assert.deepEqual(partnerOnly(),[false,false,false,true]);
  assert.equal(status.textContent,'3 shared choices');
  controls[1].checked=false;
  highlightOverlap(form,{languages:['hi'],cinemas:['Bollywood']},[]);
  assert.deepEqual(flags(),[true,false,false,false]);
  assert.deepEqual(partnerOnly(),[false,true,false,false]);
  assert.equal(status.textContent,'1 shared choice');
  highlightOverlap(form,null,[]);
  assert.deepEqual(flags(),[false,false,false,false]);
  assert.deepEqual(partnerOnly(),[false,false,false,false]);
  assert.equal(status.textContent,'');
});

test('suggested changes yield enough shared movies and keep genres intact', () => {
  const a = {languages:['en'], cinemas:['Hollywood'], genres:['Comedy'], languageMode:'required'};
  const b = {languages:['hi'], cinemas:['Bollywood'], genres:['Action'], languageMode:'required'};
  for (const [own, partner] of [[a,b],[b,a],[{...a,cinemas:[]},b],[{...b,languageMode:'preferred'},a]]) {
    const options = suggestions(movies, own, partner, languages);
    assert.ok(options.length);
    for (const {patch,count} of options) {
      const updated = {...own,...patch};
      assert.deepEqual(updated.genres,own.genres);
      assert.ok(count >= 12);
      assert.equal(count,movies.filter(m=>accepts(m,updated)&&accepts(m,partner)).length);
    }
  }
});

async function testApi(t) {
  const dir = await mkdtemp(join(tmpdir(), 'moviematch-setup-'));
  const server = spawn(process.execPath, ['server.js'], {
    env: {...process.env, PORT:'0', MOVIEMATCH_DATA_DIR:dir}, windowsHide:true
  });
  t.after(async () => {
    if (server.exitCode === null) {
      const exit = once(server,'exit');
      server.kill();
      await exit;
    }
    await rm(dir, {recursive:true, force:true});
  });
  const [message] = await once(server.stdout,'data');
  const port = message.toString().match(/localhost:(\d+)/)[1];
  async function api(path, token, input, status=200) {
    const response = await fetch('http://127.0.0.1:'+port+'/api/rooms'+path, {
      method: input ? 'POST':'GET', headers:{authorization:'Bearer '+token,'content-type':'application/json'},
      body:JSON.stringify(input)
    });
    const data = await response.json();
    assert.equal(response.status,status,data.error);
    return data;
  }
  return api;
}

test('group rooms enforce capacity, shared confirmation, five picks and private ratings', {timeout:60000}, async t=>{
  const api=await testApi(t);
  for(const capacity of [2,11,3.5]) await api('',null,{capacity},400);
  await api('',null,{capacity:3,strategy:'unknown'},400);
  for(const [capacity,strategy] of [[3,undefined],[3,'equitable'],[3,'hybrid'],[3,'blend'],[10,'attention']]) {
    const host=await api('',null,{capacity,strategy},201);
    assert.equal(host.state.strategy,strategy || 'combined');
    const path='/'+host.state.code;
    const players=[host];
    for(let i=1;i<capacity;i++) players.push(await api(path+'/join',null,{name:'Member '+i}));
    await api(path+'/join',null,{},409);
    for(const [index,p] of players.entries()) {
      const state=await api(path+'/preferences',p.token,{genres:['Comedy'],languages:['hi']});
      assert.equal(state.preferencesReady,index===capacity-1);
    }
    if(capacity===3){
      await api(path+'/edit',players[2].token,{});
      assert.equal((await api(path,host.token)).preferences,null);
      for(const p of players) await api(path+'/preferences',p.token,{genres:[]});
    }
    let state;
    for(const p of players) {
      state=await api(path,p.token);
      for(let i=0;i<12;i++){
        const movieId=state.deck.find(id=>!state.votes[id]);
        assert.ok(movieId);
        state=await api(path+'/vote',p.token,{movieId,vote:'pass'});
      }
    }
    assert.equal(state.ready,false);
    assert.ok(state.deck.length>12);
    assert.equal(new Set(state.deck).size,state.deck.length);
    state=await api(path+'/finish',host.token,{});
    assert.equal(state.results.length,5);
    assert.equal(new Set(state.results.map(r=>r.id)).size,5);
    if(capacity===10) assert.ok(state.results.every(r=>movies.find(m=>m.id===r.id).language==='hi'));
    const movieId=state.results[0].id;
    await api(path+'/again',host.token,{},409);
    await api(path+'/choose',host.token,{movieId});
    for(const [i,p] of players.entries()){
      state=await api(path+'/rate',p.token,{movieId,rating:i%5+1});
      if(i<capacity-1) assert.equal(state.feedback.ratings,null);
    }
    assert.equal(state.feedback.ratings.length,capacity);
    const next=await Promise.all(players.map(p=>api(path+'/again',p.token,{})));
    assert.equal(new Set(next.map(p=>p.state.code)).size,1);
    assert.equal(new Set(next.map(p=>p.token)).size,capacity);
    for (const [i,p] of next.entries()) {
      assert.equal(p.state.index,i);
      assert.equal(p.state.strategy,strategy || 'combined');
      assert.equal(p.state.nights,1);
      assert.deepEqual(p.state.groupLikes,state.feedback.ratings.map(r=>Number(r>=4)));
      assert.equal(p.state.preferencesReady,false);
    }
  }
});

test('both players must confirm before either receives cards or votes', {timeout:20000}, async t => {
  const api=await testApi(t);
  const hindi = new Set(movies.filter(m=>m.language==='hi').map(m=>m.id));
  for (const mode of ['local','join']) {
    const host = await api('',null,{},201);
    const room = '/'+host.state.code;
    assert.deepEqual(host.state.deck,[]);
    await api(room+'/draft',host.token,{genres:['Comedy'],languages:['en'],cinemas:['Hollywood']});
    const guest = await api(room+'/'+mode,host.token,{});
    assert.equal(guest.state.partnerDraft,true);
    assert.deepEqual(guest.state.partnerGenres,['Comedy']);
    assert.deepEqual(guest.state.partnerFilters.cinemas,['Hollywood']);
    await api(room+'/draft',guest.token,{genres:['Action'],languages:['hi'],languageMode:'preferred'});
    const preview = await api(room,host.token);
    assert.equal(preview.partnerDraft,true);
    assert.equal(preview.partnerFilters.languageMode,'preferred');
    assert.deepEqual(preview.partnerGenres,['Action']);
    assert.equal(preview.preferences,null);
    assert.equal(preview.preferencesReady,false);
    await api(room+'/draft',guest.token,{genres:[],languages:[]});
    assert.deepEqual((await api(room,host.token)).partnerGenres,[]);
    const waiting = await api(room+'/preferences',host.token,{genres:['Drama'],languages:['hi'],languageMode:'preferred'});
    assert.equal(waiting.preferencesReady,false);
    assert.equal((await api(room,guest.token)).partnerDraft,false);
    assert.deepEqual(guest.state.deck,[]);
    assert.deepEqual((await api(room,host.token)).deck,[]);
    const error = await api(room+'/vote',host.token,{movieId:'early',vote:'like'},409);
    assert.match(error.error,/Both players/);
    const editing = await api(room+'/edit',host.token,{});
    assert.equal(editing.preferences,null);
    assert.deepEqual(editing.draft.genres,['Drama']);
    assert.deepEqual(editing.draft.filters.languages,['hi']);
    assert.equal(editing.draft.filters.languageMode,'preferred');
    const other = await api(room+'/preferences',guest.token,{genres:['Action'],languages:['hi']});
    assert.equal(other.preferencesReady,false);
    assert.equal(other.partnerDraft,true);
    assert.deepEqual(other.deck,[]);
    await api(room+'/edit',guest.token,{});
    await api(room+'/preferences',host.token,{genres:['Comedy'],languages:['en']});
    const conflict = await api(room+'/preferences',guest.token,{genres:['Action'],languages:['hi']});
    assert.equal(conflict.conflictCount,0);
    assert.equal(conflict.partnerDraft,false);
    assert.deepEqual(conflict.partnerGenres,['Comedy']);
    assert.equal(conflict.preferencesReady,false);
    assert.deepEqual(conflict.deck,[]);
    const saved = await api(room,host.token);
    assert.equal(saved.conflictCount,0);
    assert.deepEqual(saved.preferences,['Comedy']);
    assert.deepEqual(saved.partnerGenres,['Action']);
    assert.deepEqual(saved.partnerFilters.languages,['hi']);
    await api(room+'/vote',guest.token,{movieId:'early',vote:'like'},409);
    if (mode === 'local') {
      await api(room+'/draft',guest.token,{genres:['Action'],languages:['hi','ta']});
      const revising = await api(room+'/preferences',host.token,{genres:['Comedy'],languages:['en'],languageMode:'preferred'});
      assert.equal(revising.preferencesReady,false);
      assert.equal(revising.partnerDraft,true);
      await api(room+'/preferences',guest.token,{genres:['Action'],languages:['hi']});
    } else {
      await api(room+'/preferences',guest.token,{genres:['Action'],languages:['hi','en']});
    }
    const [editor,otherPlayer] = mode === 'local' ? [guest,host] : [host,guest];
    const original = await api(room,editor.token);
    assert.equal(original.canEditPreferences,true);
    const reopened = await api(room+'/edit',editor.token,{});
    assert.deepEqual(reopened.draft.filters,original.filters);
    assert.deepEqual(reopened.draft.genres,original.preferences);
    const paused = await api(room,otherPlayer.token);
    assert.equal(paused.preferencesReady,false);
    assert.deepEqual(paused.deck,[]);
    assert.equal(paused.reconfirm,true);
    assert.deepEqual(paused.partnerBaseline,{...original.filters,genres:original.preferences});
    await api(room+'/draft',editor.token,{...original.filters,genres:['Drama']});
    const live = await api(room,otherPlayer.token);
    assert.deepEqual(live.partnerBaseline,paused.partnerBaseline);
    assert.equal(live.partnerDraft,true);
    assert.ok(preferenceChanges(live.partnerBaseline,live.partnerFilters,live.partnerGenres)
      .some(c=>c.kind==='added' && c.value==='Drama'));
    assert.equal(paused.preferences,null);
    assert.deepEqual(paused.draft.filters,original.partnerFilters);
    assert.deepEqual(paused.draft.genres,original.partnerGenres);
    await api(room+'/vote',otherPlayer.token,{movieId:original.deck[0],vote:'pass'},409);
    const confirmed = await api(room+'/preferences',editor.token,{...original.filters,genres:['Drama']});
    assert.equal(confirmed.preferencesReady,false);
    assert.deepEqual((await api(room,otherPlayer.token)).partnerBaseline,paused.partnerBaseline);
    assert.deepEqual(confirmed.deck,[]);
    for (const player of [host,guest]) {
      await api(room+'/vote',player.token,{movieId:original.deck[0],vote:'like'},409);
    }
    assert.deepEqual((await api(room,otherPlayer.token)).partnerGenres,['Drama']);
    const resumed = await api(room+'/preferences',otherPlayer.token,{...paused.draft.filters,genres:paused.draft.genres});
    assert.equal(resumed.preferencesReady,true);
    assert.equal(resumed.reconfirm,false);
    assert.equal(resumed.partnerBaseline,null);
    for (const player of [host,guest]) {
      const state = await api(room,player.token);
      assert.equal(state.preferencesReady,true);
      assert.equal(state.deck.length,12);
      assert.equal(state.conflictCount,null);
      if (mode === 'local') assert.ok(state.deck.every(id=>hindi.has(id)));
      else assert.ok(state.deck.every(id=>movies.find(m=>m.id===id).language==='en'));
      await api(room+'/vote',player.token,{movieId:state.deck[0],vote:'like'});
      for (const p of [host,guest]) await api(room+'/edit',p.token,{},409);
      if (player === host) {
        const undone = await api(room+'/undo',host.token,{});
        assert.deepEqual(undone.counts,[0,0]);
        assert.equal(undone.canEditPreferences,false);
        await api(room+'/edit',guest.token,{},409);
      }
    }
  }
});

test('blended group ranking ignores withheld ratings and handles unknown movies',()=>{
  assert.equal(cohortRate({movieLensId:-1}),.5);
  const history=snapshotProfiles([newProfile(),newProfile(),newProfile()],newPair(),Date.now());
  const rows=movies.slice(0,10).map(movie=>({movie,scores:[.25,.5,.75]}));
  const rank=stars=>rankGroup(rows.map(row=>({...row,ratings:[stars,stars,stars]})),[{}, {}, {}],history,'blend')
    .map(p=>[p.movie.id,p.predicted]);
  const picks=rank(1);
  assert.deepEqual(picks,rank(5));
  assert.equal(picks.length,5);
  assert.ok(picks.every(([,ps])=>ps.every(p=>p>=0 && p<=1)));
});

test('new pair rooms include recent posters and freeze on a mutual pick after three swipes each',async t=>{
  const api=await testApi(t);
  const host=await api('',null,{},201);
  const path='/'+host.state.code;
  const guest=await api(path+'/join',null,{});
  for(const p of [host,guest]) await api(path+'/preferences',p.token,{genres:[]});
  let state;
  for(const p of [host,guest]){
    state=await api(path,p.token);
    assert.ok(movies.some(m=>m.id===state.deck[1] && m.released && m.poster));
    const opening=state.deck.map(id=>movies.find(m=>m.id===id));
    assert.equal(opening[0].cinema,'Bollywood');
    assert.ok(new Set(opening.map(m=>m.language).filter(Boolean)).size>=5);
    assert.equal(new Set(state.deck).size,12);
    for(let i=0;i<3;i++){
      assert.equal(state.ready,false);
      state=await api(path+'/vote',p.token,{movieId:state.deck[i],vote:i===1?'like':'pass'});
    }
  }
  assert.equal(state.stop,'match');
  assert.equal(state.results.matches.length,1);
  assert.equal((await api(path,host.token)).ready,true);
  await api(path+'/vote',guest.token,{movieId:state.deck[3],vote:'like'},409);
});

test('two seats swipe concurrently and refill without waiting for the slower seat',async t=>{
  const api=await testApi(t);
  const host=await api('',null,{},201);
  const path='/'+host.state.code;
  const guest=await api(path+'/join',null,{});
  for(const seat of [host,guest]) await api(path+'/preferences',seat.token,{genres:[],cinemas:['Bollywood']});
  const read=seat=>api(path,seat.token);
  const swipe=(seat,s)=>api(path+'/vote',seat.token,{movieId:s.deck.find(id=>!s.votes[id]),vote:'pass'});
  let fast=await read(host);
  const first=(await read(guest)).deck[0];
  for(let i=0;i<24;i++) fast=await swipe(host,fast);
  const slow=await read(guest);
  assert.equal(slow.deck[0],first);
  assert.deepEqual(slow.counts,[24,0]);
  assert.ok(fast.deck.length>24);
  await Promise.all([swipe(host,fast),swipe(guest,slow)]);
  for(const seat of [host,guest]){
    const s=await read(seat);
    assert.deepEqual(s.counts,[25,1]);
    assert.equal(s.ready,false);
    assert.equal(new Set(s.deck).size,s.deck.length);
    assert.ok(s.deck.every(id=>movies.find(m=>m.id===id).cinema==='Bollywood'));
  }
});
