import assert from 'node:assert/strict';
import {RunGame} from '../../Build/Game.mjs';
function mock(data={}){const cache={...data};const post=[];const api={Read:(k,d)=>cache[k]??d,Save:(k,v)=>cache[k]=v,Audio:()=>{},Submit:(...args)=>{post.push(args)},Refresh:()=>{},Rank:()=>-1,Camera:()=>{},Model:()=>{},Image:()=>{}};return {cache,post,api}}
const m=mock({wallet:4567,avatar:2,characters:5,level:1,best:9201});let g=new RunGame();g.Init(m.api,10);assert.equal(g.difficulty,2);assert.equal(g.quality,3);assert.equal(g.wallet,4567);assert.equal(g.characters,5);assert.equal(g.best,9201);g.Resize(16/9);
g.StartRun();g.items=[];g.nextRow=200;
g.Spawn(6,1,.1,1);g.Step(1/120);assert.equal(g.coins,0);
g.Spawn(6,0,.1,1);g.Step(1/120);assert.equal(g.coins,1);
assert.equal(g.wallet,4568);g.Home();
const speeds=[];
for(let level=0;level<3;level++){
 let runs=0,max=0,min=Infinity,coins=0;
 for(let seed=0;seed<10;seed++){
  const m=mock({challengeV2:level});const g=new RunGame();g.Init(m.api,107*seed+1);g.StartRun();let first=g.speed;
  for(let frames=0;g.mode===1 && g.distance<2500 && frames<20000;frames++){
   let goal=g.target,betweenTrains=false,nearest=1e6;
   for(let p of g.items){if(p.kind>=3&&p.kind<=5&&p.z<=0&&p.z>=-16)betweenTrains=true;if(p.kind>=6&&!p.gone&&p.z>0&&p.z<nearest){nearest=p.z;goal=p.lane;}}
   if(!betweenTrains&&g.target!==goal&&nearest<=13)g.Command(goal<g.target?'left':'right');
   for(let p of g.items){if(p.lane!==goal||p.z<0||p.z/g.speed>.36)continue;if(p.kind===1&&g.foot===0&&g.vertical===0)g.Command('up');if(p.kind===2&&g.slide===0)g.Command('down')}
   g.Tick(1/(seed%2===0?30:60));
   assert(g.items.length<125);
  }
  if(g.mode!==1){console.log('Collision',level,seed,g.distance,g.reason,'x',g.runnerX,'target',g.target,'foot',g.foot);console.log(g.items.filter(p=>p.z<25));process.exit(1)}
  assert(g.distance>=2500);g.Home();assert(m.post.length===1);assert(m.post[0][1] <= (m.post[0][0]+10)*6);runs++;max=Math.max(max,g.speed);min=Math.min(min,first);coins+=m.post[0][1];
 }
 speeds.push({level,runs,start:min,top:max,coins})
}
console.log(speeds);
