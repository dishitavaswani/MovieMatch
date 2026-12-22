import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {context,attention,dimension} from './attention.js';
import {loss} from './scripts/train-attention.js';

const nets=JSON.parse(readFileSync(new URL('./data/attention.json',import.meta.url)));
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-7,a+' vs '+b);
test('attention normalizes across 2-10 members and follows members across seats',()=>{
  for(const name of ['attention','equitable']) {
    const {params}=nets[name];
    assert.equal(params.length,dimension);
    for(let n=2;n<=10;n++) {
      const rates=Array.from({length:n},(_,i)=>i/n);
      const values=rates.map(p=>1-p);
      const first=attention(values,context(rates,12),params);
      close(first.weights.reduce((a,b)=>a+b),1);
      const second=attention(values.reverse(),context(rates.reverse(),12),params);
      close(first.score,second.score);
      first.weights.forEach((w,i)=>close(w,second.weights[n-1-i]));
    }
  }
});
test('both training objectives agree with numerical gradients',()=>{
  const sample={ctx:context([.7,.2,.5],10),options:[
    {v:[.3,.8,.4],y:[0,1,0]}, {v:[.8,.5,.2],y:[1,0,0]}, {v:[.2,.1,.9],y:[0,0,1]}
  ]};
  const p=[...nets.equitable.params];
  const gradients=[];
  for(const lambda of [0,.5]) {
    const grad=Array(dimension).fill(0);
    loss(sample,p,lambda,grad);
    gradients.push(grad);
    for(let k=0;k<p.length;k++) {
      const prev=p[k], eps=1e-5;
      p[k]=prev+eps;
      const plus=loss(sample,p,lambda);
      p[k]=prev-eps;
      const minus=loss(sample,p,lambda);
      p[k]=prev;
      close((plus-minus)/(2*eps),grad[k]);
    }
  }
  assert.notDeepEqual(...gradients);
});
