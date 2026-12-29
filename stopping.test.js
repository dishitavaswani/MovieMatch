import {test} from 'node:test';
import assert from 'node:assert/strict';
import {stoppingRule} from './scripts/stopping.js';

test('stable predictions require five swipes',()=>{
  const stop=stoppingRule();
  for(let n=2;n<=5;n++) assert.equal(stop(n,Array(40).fill(.5)),n===5);
});

test('rank churn and large shifts restart the stability streak',()=>{
  for(const change of [[.51,.51,.51,.51,.51],Array(40).fill(.8)]){
    const stop=stoppingRule();
    const initial=Array(40).fill(.5);
    const changed=initial.slice();
    changed.splice(10,change.length,...change);
    for(let n=2;n<=7;n++)assert.equal(stop(n,n<5?initial:changed),false);
    assert.equal(stop(8,changed),true);
  }
});

test('unstable predictions stop at the cap',()=>{
  const stop=stoppingRule();
  for(let n=2;n<=30;n++)assert.equal(stop(n,Array(40).fill(n%2)),n===30);
});
