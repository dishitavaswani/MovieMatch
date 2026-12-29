import {test} from 'node:test';
import assert from 'node:assert/strict';
import {fitTaste} from './scripts/india-taste.js';

test('viewer updates change similar titles in opposite directions without affecting other viewers',()=>{
  const rows=Array.from({length:80},(_,i)=>[[1,i%2?5:1],[2,i%2?5:1],[3,i%2?1:5]]);
  const model=fitTaste(rows);
  const first=model.profile([]), second=model.profile([]), untouched=model.profile([]);
  first.observe(1,1);
  second.observe(1,0);
  assert.ok(first.predict(2)>second.predict(2));
  assert.ok(first.predict(3)<second.predict(3));
  assert.equal(untouched.predict(2),model.prior(2));
  assert.equal(first.predict(999),.5);
  assert.equal(first.predict(2),model.profile([[1,1]]).predict(2));
});

test('sparse and constant ratings yield bounded scores even after many events',()=>{
  const model=fitTaste([[[1,3],[2,3]],[[3,5],[4,1]]]);
  const p=model.profile([[1,1]]);
  for(let i=0;i<100;i++)p.observe(3,0);
  for(const id of [1,2,3,4,5])assert.ok(p.predict(id)>0 && p.predict(id)<1);
});

test('active selection favors informative cards and avoids repeating a known signal',()=>{
  const histories=Array.from({length:200},(_,i)=>{
    const a=i%2?5:1,b=i%4<2?5:1;
    return [[1,a],[2,a],[3,6-a],[4,6-a],[5,b],[6,6-b]];
  });
  const model=fitTaste(histories);
  assert.equal(model.query([999,1,2,3],[]),1);
  assert.equal(model.query([2,5,6],[[1,1]]),5);
  assert.equal(model.query([999],[]),999);
});

import {embedding,similarity} from './scripts/film-features.js';
test('film metadata separates roles, deduplicates style tags and skips missing fields',()=>{
  const person={slug:'a'};
  const a=embedding([person],[],['family'],[],['Funny, Funny']);
  const b=embedding([],[person],[],['family'],['funny']);
  assert.equal(similarity(a,b),.5);
  assert.equal(similarity(a,undefined),0);
  assert.equal(similarity(a,a),.75);
});

import {fitFeatureAttention} from './scripts/feature-attention.js';
test('attention learns normalized viewer-specific field weights and updates independently',()=>{
  const ids=Array.from({length:16},(_,i)=>i+1);
  const vectors=new Map(ids.map(id=>[id,embedding([{slug:'actor'+id%2}],[{slug:'director'+id%3}],[],[],[])]));
  const training=Array.from({length:80},(_,i)=>ids.map(id=>[id,(i+id)%2?5:1]));
  const model=fitFeatureAttention(training,vectors,()=>.5);
  const context=ids.slice(0,6).map(id=>({id,error:id%2?.5:-.5}));
  const weights=model.weights(context);
  assert.ok(weights.every(x=>x>0 && x<1));
  assert.ok(Math.abs(weights.reduce((a,b)=>a+b)-1)<1e-10);
  assert.ok(weights[0]>weights[1]);
  assert.equal(model.content(1,999,weights),0);
  assert.equal(model.content(1,3,[.25,.25,.25,.25]),.15*similarity(vectors.get(1),vectors.get(3)));
  const taste=fitTaste(training,vectors,true);
  const a=taste.profile([[1,1]]),b=taste.profile([[1,1]]);
  const initial=a.affinity(1,4);
  a.observe(5,1);
  assert.notEqual(a.affinity(1,4),initial);
  assert.equal(b.affinity(1,4),initial);
});
