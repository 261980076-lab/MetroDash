import {createCanvas,GlobalFonts} from '@napi-rs/canvas'
import fs from 'node:fs'
const root='Assets/MetroDash/Resources/MetroDash/'
for (const [name,alias] of [['lilita-one','Lilita'],['titan-one','Titan']]){
 const file='node_modules/@fontsource/'+name+'/files/'+name+'-latin-400-normal.woff2'
 if(!GlobalFonts.registerFromPath(file,alias))throw Error(file)
}
const ink='#102031',light='#FFFFFF',yellow='#F3C86E',cold='#24465A',aqua='#78E0E1'
let sheets=[],c
function tile(name,w,h,draw,res=1.8){
 let canvas=createCanvas(Math.ceil(w*res),Math.ceil(h*res));c=canvas.getContext('2d')
 c.scale(res,res);c.lineJoin='round';c.lineCap='round';draw(w,h);sheets.push({name,canvas})
}
function grad(y,h,...colors){let g=c.createLinearGradient(0,y,0,y+h);colors.forEach((k,i)=>g.addColorStop(i/(colors.length-1),k));return g}
function path(k,p,stroke=0){
 c.beginPath();p.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));if(stroke){c.strokeStyle=k;c.lineWidth=stroke;c.stroke()}else{c.closePath();c.fillStyle=k;c.fill()}
}
function rect(k,x,y,w,h,r=0){c.beginPath();c.roundRect(x,y,w,h,r);c.fillStyle=k;c.fill()}
function circle(k,x,y,r){c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fillStyle=k;c.fill()}
function label(str,x,y,size,k=light,stroke=0,edge=ink,font="Lilita"){
 c.font=size+'px '+font;c.textAlign='center';c.textBaseline='middle'
 if(stroke){c.strokeStyle=edge;c.lineWidth=stroke;c.strokeText(str,x,y)}
 c.fillStyle=k;c.fillText(str,x,y)
}
function spark(x,y,s,k){path(k,[[x,y-s],[x+.2*s,y-.21*s],[x+.77*s,y],[x+.19*s,y+.22*s],[x,y+s],[x-.19*s,y+.22*s],[x-.8*s,y],[x-.22*s,y-.23*s]])}
tile('logo',550,320,()=>{
 c.translate(273,160);c.rotate(-.091);c.transform(1,0,-.155,1,0,0)
 for(let i=0;i<3;i++){
  let x=-252+i*20,y=-58+i*42
  path(ink,[[x-13,y],[x+99,y],[x+112,y+37],[x+25,y+37]])
  path(i===0?aqua:yellow,[[x,y+7],[x+99,y+7],[x+99,y+23],[x+25,y+23]])
 }
 function word(str,x,y,sz,k,edge,sw){
  c.save();c.translate(x,y);c.font=sz+'px Titan'
  let w=c.measureText(str).width;c.scale(399/w,1)
  label(str,0,0,sz,k,sw,edge,'Titan');c.restore()
 }
 for(let [color,stroke,off] of [[ink,34,14],['#0a2549',33,2],['#20366a',23,1],['#0879af',9,6]]){
  word('METRO',6,-60+off,125,color,color,stroke)
  word('DASH',-3,46+off,159,color,color,stroke)
 }
 word('METRO',6,-60,125,grad(-111,92,'#ffffff','#ffffff','#90edff'),ink,7)
 word('DASH',-3,49,159,'#eb5006',ink,9)
 word('DASH',-3,42,159,grad(-14,114,'#fff771','#ffcf0e','#ff8811'),ink,5)
 for(let [x,y,s] of [[197,-106,28],[-161,-111,17],[-178,78,17],[195,72,23]]){spark(x,y,s+6,ink);spark(x,y,s,'#fffbd4')}
})
function button(w,h,gold=false){
 const rad=Math.min((h-12)/2,18)
 rect('#091725e8',2,4,w-4,h-4,rad+4)
 rect(gold?'#b98136':'#456b82',5,5,w-10,h-13,rad+1)
 rect(gold?grad(7,h-15,'#ffe49a','#d99b37'):grad(7,h-15,'#315e73','#1c344e'),7,7,w-14,h-18,rad)
 rect(gold?'#fff1bc':'#8db5bf',12,9,w-24,2,1)
}
for(let [name,str] of Object.entries({play:'PLAY',resume:'RESUME',retry:'RETRY',equip:'EQUIP',char1:'1,000',char2:'3,000',char3:'6,000',char4:'12,000',char5:'30,000',buy1:'100 COINS',buy2:'220 COINS',buy3:'400 COINS',ok:'GOT IT'}))tile(name,264,86,(w,h)=>{
 button(w,h,true)
 if(name.startsWith('char'))cash(47,39)
 if(name==='play')path(ink,[[53,22],[53,55],[80,39]])
 label(str,w/2+(name==='play'?17:0),h/2-5,name==='play'?50:37,ink)
 spark(w-21,16,7,'#fff2c4')
})
function cash(x,y){
 circle('#a95809',x,y+1,17);circle('#fff8a3',x,y,16);circle('#ffba06',x,y,14);circle('#f48800',x,y,10)
 path('#fff68f',[[x,y-8],[x+6,y-8],[x+1,y-1],[x+5,y-1],[x-5,y+9],[x-2,y+1],[x-6,y+1]])
}
function trophy(x,y){
 for(let s of [-1,1])path('#ffac00',[[x+s*6,y-9],[x+s*15,y-9],[x+s*13,y-1],[x+s*6,y+2]],3.8)
 rect('#ffa309',x-3,y+1,6,11);rect('#ffcf19',x-9,y+10,18,5,2)
 rect(grad(y-12,18,'#fff591','#ffbf00'),x-10,y-13,20,19,[2,2,9,9]);spark(x,y-5,5,light)
}
for(let key of ['bank','top','points','range'])tile(key,164,53,(w,h)=>{
 rect('#101e2ee8',1,1,w-2,h-2,15);rect('#507181',4,4,w-8,1.7,1)
 if(key==='bank')cash(26,26)
 if(key==='top')trophy(26,26)
 if(key==='points')path(yellow,Array.from({length:10},(_,i)=>[26+Math.sin(i*.6283)*(i%2?8:17),26-Math.cos(i*.6283)*(i%2?8:17)]))
 if(key==='range')label('M',25,26,22,aqua)
})
for(let key of ['sound','quiet','help','exit','pause','previous','next','closet'])tile(key,72,72,(w,h)=>{
 button(w,h,false)
 c.translate(36,32)
 if(key==='closet'){
  let p=[[-7,-16],[-20,-11],[-25,-1],[-16,5],[-13,1],[-13,18],[13,18],[13,1],[16,5],[25,-1],[20,-11],[7,-16],[4,-10],[-4,-10],[-7,-16]]
  path(ink,p,5);path(light,p);path('#167bd2',[[-1,-4],[6,-4],[1,2],[5,2],[-5,13],[-2,5],[-6,5]])
 }else if(key==='sound'||key==='quiet'){
  path(light,[[-17,-6],[-11,-6],[0,-15],[0,15],[-11,6],[-17,6]])
  if(key==='sound')for(let r of [10,17]){c.beginPath();c.arc(-1,0,r,-.83,.83);c.strokeStyle=light;c.lineWidth=4;c.stroke()}
  else for(let s of [-1,1])path(light,[[6,s*6],[17,-s*6]],4)
 }else if(key==='pause')for(let s of [-1,1])rect(light,s*8-5,-13,10,26,3)
 else if(key==='help')label('?',0,-1,41,light,3)
 else if(key==='exit')for(let s of [-1,1])path(light,[[-11,s*11],[11,-s*11]],8)
 else{let s=key==='previous'?1:-1;path(light,[[5*s,-12],[-7*s,0],[5*s,12]],8)}
})
for(let [i,name] of ['EASY','NORMAL','HARD'].entries())tile('level'+i,244,51,(w,h)=>{
 rect(ink,1,1,w-2,h-2,24)
 rect('#304977',4,4,w-8,h-9,21)
 let k=['#7df57c','#fff372','#ff8874'][i]
 label(name,131,25,24,k)
 for(let j=0;j<3;j++)rect(j<=i?k:'#182951',48+j*8,29-j*5,6,7+j*5,2)
 for(let s of [-1,1])path(light,[[122+s*94,18],[122+s*101,25],[122+s*94,32]],4)
})
for(let i=0;i<10;i++)tile('d'+i,28,43,()=>label(''+i,14,20,39,light))
tile('wash',24,24,()=>rect('#0e1642',0,0,24,24))
tile('white',24,24,()=>rect(light,0,0,24,24))
tile('fill',6,6,()=>rect(aqua,0,0,6,6))
tile('panel',384,456,(w,h)=>{
 rect('#0a1526f5',1,1,w-2,h-2,23);rect('#557787',4,4,w-8,h-10,20);rect(grad(8,h,'#183749','#0e2033'),6,6,w-12,h-15,19);rect('#8faeb9',22,13,w-44,1.5,1)
})
for(const [key,str] of Object.entries({paused:'PAUSED',over:'RUN OVER',record:'NEW BEST!',leaders:'TOP RUNS',hero0:'MANGO',hero1:'NOVA',hero2:'PIP',hero3:'BOLT',hero4:'NORI',hero5:'ORBIT',controls:'HOW TO PLAY',outfits:'OUTFITS',skin0:'HARBOR',skin1:'EMBER',skin2:'AQUA',skin3:'DUSK',goals:'MISSIONS',settings:'SETTINGS'}))tile(key,332,64,(w,h)=>{
 label(str,w/2,h/2+2,key==='controls'?38:40,'#071b36',4);label(str,w/2,h/2-2,key==='controls'?38:40,grad(11,40,'#fff7dc','#efbf75'),1)
})
for(const [key,str] of Object.entries({offline:'OFFLINE   •   LOCAL BEST',rank:'YOUR RANK',empty:'FINISH A RUN TO RANK',leap:'JUMP OVER THE BARRIER',roll:'SLIDE UNDER THE SIGN',dodge:'SWITCH LANES',ramp:'RUN UP THE RAMP',magnet:'2× COIN BOOST',shield:'SHIELD ON',saved:'SHIELD SAVE!',short:'COLLECT MORE COINS',exitRun:'BACK TO MENU',score:'SCORE',help1:'LEFT / RIGHT     CHANGE LANE',help2:'UP / SPACE     JUMP',help3:'DOWN     SLIDE',help4:'SWIPE OR USE ARROW KEYS',help5:'P / ESC     PAUSE',hint0:'SWIPE LEFT / RIGHT',hint1:'SWIPE UP TO JUMP',hint2:'SWIPE DOWN TO SLIDE'}))tile(key,332,48,(w,h)=>{
 if(!key.startsWith('help')&&key!=='score')rect(key==='exitRun'?'#365384':'#101c46eb',1,1,w-2,h-2,23)
 label(str,w/2,h/2-1,22,key==='help4'||key==='score'?aqua:light)
})
tile('credit',220,39,()=>label('Developed by Arham',110,19,21,light,4))
for(let [key,txt] of Object.entries({settingsBtn:'SETTINGS',goalsBtn:'MISSIONS',switch0:'CHARACTERS   ›',switch1:'OUTFITS   ›',audio0:'SOUND   ON',audio1:'SOUND   OFF',detail0:'GRAPHICS   LOW',detail1:'GRAPHICS   MEDIUM',detail2:'GRAPHICS   HIGH',detail3:'GRAPHICS   ULTRA',touch0:'TOUCH BUTTONS   OFF',touch1:'TOUCH BUTTONS   ON',claim:'CLAIM',done:'DONE',wait:'LOCKED',earned:'CLAIMED',helpBtn:'CONTROLS'})){
 let w=key==='settingsBtn'||key==='goalsBtn'?158:(['claim','wait','earned'].includes(key)?113:304)
 tile(key,w,56,()=>{
  if(key==='wait'||key==='earned')rect('#173265',1,2,w-2,48,21)
  else button(w,56,key==='claim')
  label(txt,w/2,24,w===113?17:(w===158?21:23),key==='claim'?ink:light,key==='claim'?0:2)
 })
}
for (let [i,txt] of ['3 RUNS    +40','100 COINS    +75','1,000 M    +150'].entries())tile('goal'+i,190,40,()=>label(txt,95,20,23,light))
for(let [i,key] of ['left','up','down','right'].entries())tile(key,64,64,()=>{
 circle('#12204bd9',32,32,31);c.translate(32,32);c.rotate([Math.PI,-Math.PI/2,Math.PI/2,0][i])
 path(light,[[-17,-5],[2,-5],[2,-16],[19,0],[2,16],[2,5],[-17,5]])
})
for(let i=1;i<=5;i++)tile('place'+i,56,46,()=>label('#'+i,28,22,25,yellow))
sheets.sort((a,b)=>b.canvas.height-a.canvas.height||b.canvas.width-a.canvas.width)
const atlas=createCanvas(2048,4096),ctx=atlas.getContext('2d')
let index=[],x=3,y=3,tall=0
for(let {name,canvas} of sheets){
 const w=canvas.width,h=canvas.height
 if(x+w>=2046){x=3;y+=tall+5;tall=0}
 ctx.drawImage(canvas,x,y);index.push([name,x,y,w,h].join(' '));x+=w+5;tall=Math.max(tall,h)
}
if(y+tall>4096)throw Error('atlas too small '+(y+tall))
console.log('Atlas height',y+tall)
fs.writeFileSync(root+'atlas.bytes',atlas.toBuffer('image/png'))
fs.writeFileSync(root+'sprites.txt',index.join('\n'))
