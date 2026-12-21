import {test} from 'node:test';
import assert from 'node:assert/strict';
import {toss,grade,moment} from './rules.mjs';
test('flight and scoring on both input paths',()=>{
 for(const hands of [false,true])for(const round of [1,2,8,12])for(const power of [0,.35,1]){
   const f=toss(power,round,hands),T=f.duration;
   assert.equal(moment(f,T/2).alt,1);
   assert.equal(moment(f,T).alt,0);
   assert.equal(grade(f,T-f.half-.001).caught,false);
   assert.equal(grade(f,T-f.half).caught,true);
   assert.equal(grade(f,T).points,f.base);
   assert.equal(grade(f,T+f.bonusStart).points,2*f.base);
   assert.equal(grade(f,T+f.half).points,2*f.base);
   assert.equal(grade(f,T+f.half+.001).points,0);
 }
});
test('skill progression and camera allowance',()=>{
 assert.ok(toss(1,1).height>toss(.5,1).height);
 assert.ok(toss(.5,1).half>toss(.5,2).half);
 assert.ok(toss(.5,4,true).half>toss(.5,4,false).half);
 assert.equal(toss(.5,2).base,2*toss(.5,1).base);
});
