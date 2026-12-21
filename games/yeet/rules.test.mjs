import {test} from 'node:test';
import assert from 'node:assert/strict';
import {toss,grade,moment,catchTime,charge,greenEdge,goldEdge} from './rules.mjs';

test('long holds stay at full power',()=>{
 assert.equal(charge(0),0);
 assert.equal(charge(475),.5);
 for(const ms of [950,1100,1900,5000])assert.equal(charge(ms),1);
});

test('ballistic ascent and slow-motion landing agree with the timing rail',()=>{
 for(const hands of [false,true])for(const round of [1,2,8,12])for(const power of [0,.35,1]){
   const f=toss(power,round,hands);
   assert.equal(moment(f,f.duration/2).alt,1);
   assert.equal(moment(f,f.closes).alt,0);
   assert.equal(moment(f,0).cursor,0);
   assert.ok(moment(f,.1).cursor>0);
   assert.ok(moment(f,f.opens-.001).cursor<greenEdge);
   assert.equal(moment(f,f.opens).cursor,greenEdge);
   assert.ok(Math.abs(moment(f,f.goldAt).cursor-goldEdge)<1e-10);
   assert.equal(moment(f,f.closes).cursor,1);
   for(const [t,phase,points] of [
     [f.opens-.001,'wait',0],[f.opens,'green',f.base],
     [f.goldAt-.001,'green',f.base],[f.goldAt,'gold',2*f.base],
     [f.closes,'gold',2*f.base],[f.closes+.001,'miss',0]
   ]){
     assert.equal(moment(f,t).phase,phase);
     assert.equal(grade(f,t).points,points);
   }
 }
});

test('opening toss has ample time for a reaction and an optional gold catch',()=>{
 for(const power of [0,.5,1]){
   const f=toss(power,1);
   assert.ok(f.goldAt-f.opens>.83);
   assert.ok(f.closes-f.goldAt>.41);
   assert.equal(grade(f,f.opens+.45).points,f.base);
   assert.equal(grade(f,f.goldAt+.3).points,f.gold);
 }
});

test('a near-early press buffers a standard catch, earlier taps can retry',()=>{
 const f=toss(.9,1);
 assert.equal(catchTime(f,f.opens-.151),null);
 assert.equal(catchTime(f,f.opens-.15),f.opens);
 assert.equal(catchTime(f,f.goldAt),f.goldAt);
 assert.equal(grade(f,catchTime(f,f.closes+.01)).caught,false);
});

test('more height and bigger bets raise stakes, with a timing floor and camera allowance',()=>{
 const span=f=>f.closes-f.opens;
 assert.ok(toss(1,1).base>toss(.5,1).base);
 assert.ok(span(toss(1,1))<span(toss(.5,1)));
 assert.ok(span(toss(.5,1))>span(toss(.5,2)));
 assert.ok(span(toss(.5,4,true))>span(toss(.5,4,false)));
 assert.ok(span(toss(1,40))>.65);
 assert.equal(toss(.5,2).base,2*toss(.5,1).base);
 assert.equal(toss(1,40).base,10*toss(1,1).base);
});

test('successive gold catches raise the bonus on this toss only, capped at 5×',()=>{
 for(const [streak,rate] of [[0,2],[1,3],[2,4],[3,5],[8,5]]){
   const f=toss(1,2,false,streak);
   assert.equal(f.bonus,rate);
   assert.equal(grade(f,f.opens).points,310);
   assert.equal(grade(f,f.goldAt).points,310*rate);
 }
});

test('a green catch ends the gold streak and preserves all earlier points',()=>{
 let pot=0,streak=0,round=1;
 for(const [gold,expected] of [[false,155],[true,775],[true,2170],[false,2790],[true,4340]]){
   const f=toss(1,round++,false,streak);
   const hit=grade(f,gold?f.goldAt:f.opens);
   pot+=hit.points;
   streak=hit.streak;
   assert.equal(pot,expected);
 }
});
