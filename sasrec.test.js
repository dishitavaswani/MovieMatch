import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {L,encode,predictNext,trainExample} from './sasrec.js';
import {calibrate,learnNight,newProfile,newPair} from './model.js';
import {movies} from './catalog.js';
const net=JSON.parse(readFileSync('data/sasrec.json'));
const ids=Object.keys(net.items);
const history=ids.slice(0,L).map((id,i)=>[id,i%2]);
test('SASRec respects order and the history window, and handles cold titles',()=>{
  const state=encode(net,history);
  assert.deepEqual(state,encode(net,[[ids[L],1],...history]));
  assert.notDeepEqual(state,encode(net,history.slice().reverse()));
  assert.equal(predictNext(net,state,'missing'),null);
  assert.equal(predictNext(net,encode(net,[]),ids[0]),null);
});
test('SASRec backward pass matches numerical derivatives',()=>{
  const grads=new Map(),id=ids[L];
  trainExample(net,history,id,1,grads);
  const loss=()=>-Math.log(predictNext(net,encode(net,history),id));
  for(const [w,g] of grads){
    const k=g.findIndex(x=>Math.abs(x)>1e-7);
    if(k<0) continue;
    const old=w[k],eps=1e-6;
    w[k]=old+eps;const hi=loss();
    w[k]=old-eps;const lo=loss();
    w[k]=old;
    assert.ok(Math.abs((hi-lo)/(2*eps)-g[k])<1e-5);
  }
});
test('calibration follows only completed earlier rating errors',()=>{
  const people=[newProfile(),newProfile()];
  assert.equal(calibrate(.4,people[0]),.4);
  learnNight(people,newPair(),movies[0],{completedAt:1,individual:[.5,.5],ratings:[1,5],base:.5,mutual:false});
  assert.ok(calibrate(.5,people[0])<.5);
  assert.ok(calibrate(.5,people[1])>.5);
});
