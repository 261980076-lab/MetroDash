// Model authoring. Dimensions in metres, forward is +Z, the camera faces the train nose.
import * as T from 'three'
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import fs from 'node:fs'
const out='Assets/MetroDash/Resources/MetroDash/'
const V=T.Vector3, rad=Math.PI/180, models={}, cache=new Map()
let part, parent=new T.Matrix4(), tint=1
function model(name,build){
  part=models[name]={v:[],i:[],lookup:new Map()}; build()
  if(part.v.length>65535)throw Error(name)
}
function geo(key,fn){if(!cache.has(key))cache.set(key,fn());return cache.get(key)}
function pose(x,y,z,a=0,b=0,c=0,sx=1,sy=1,sz=1){
 return new T.Matrix4().compose(new V(x,y,z),new T.Quaternion().setFromEuler(new T.Euler(a*rad,b*rad,c*rad,'YXZ')),new V(sx,sy,sz))
}
function group(x,y,z,a,b,c,draw,sx=1,sy=1,sz=1){let old=parent;parent=old.clone().multiply(pose(x,y,z,a,b,c,sx,sy,sz));draw();parent=old}
const sun=new V(-.62,.73,-.48).normalize()
function add(g,col,m,shade=1){
  m=parent.clone().multiply(m)
  const nm=new T.Matrix3().getNormalMatrix(m), p=g.attributes.position,n=g.attributes.normal
  const emissive=col[0]=='!', base=parseInt(emissive?col.slice(1):col,16)
  let ids=[], v=new V(), w=new V()
  for(let i=0;i<p.count;i++){
    v.fromBufferAttribute(p,i).applyMatrix4(m);w.fromBufferAttribute(n,i).applyMatrix3(nm).normalize()
    const k=emissive?1:(.76+.12*w.y+.30*Math.max(-.55,sun.dot(w)))*shade*tint
    let rgb=[base>>16,(base>>8)&255,base&255].map((q,j)=>Math.max(0,Math.min(255,Math.round(q*k+(emissive?0:(1-k)*[17,33,64][j])))))
    let vert=[...[v.x,v.y,v.z].map(f=>Math.round(f*5000)/5000),...rgb], key=vert.join(',')
    if(!part.lookup.has(key)){part.lookup.set(key,part.v.length);part.v.push(vert)}
    ids.push(part.lookup.get(key))
  }
  for(let i=0;i<(g.index?g.index.count:ids.length);i++)part.i.push(ids[g.index?g.index.array[i]:i])
}
function box(k,x,y,z,a,b,c,r=0,rx=0,ry=0,rz=0){
 if(r)add(geo([a,b,c,r].join(),()=>new RoundedBoxGeometry(a,b,c,1,r)),k,pose(x,y,z,rx,ry,rz))
 else add(geo('b',()=>new T.BoxGeometry()),k,pose(x,y,z,rx,ry,rz,a,b,c))
}
function oval(k,x,y,z,a,b,c,rz=0,rx=0,ry=0,q=12){
 add(geo('s'+q,()=>new T.SphereGeometry(.5,q,Math.ceil(q*.65))),k,pose(x,y,z,rx,ry,rz,a,b,c))
}
function cyl(k,x,y,z,r,h,rx=0,ry=0,rz=0,ratio=1,q=12){
 add(geo('c'+q+','+ratio,()=>new T.CylinderGeometry(ratio,1,1,q)),k,pose(x,y,z,rx,ry,rz,r,h,r))
}
function pipe(k,a,b,r,ratio=1,q=9){
 let start=new V(...a), end=new V(...b), v=end.clone().sub(start), len=v.length()
 add(geo('c'+q+','+ratio,()=>new T.CylinderGeometry(ratio,1,1,q)),k,new T.Matrix4().compose(start.lerp(end,.5),new T.Quaternion().setFromUnitVectors(new V(0,1,0),v.normalize()),new V(r,len,r)))
}
function poly(k,points,z,d=.02,round=0){
 const shape=new T.Shape(points.map(p=>new T.Vector2(...p)))
 add(new T.ExtrudeGeometry(shape,{depth:d,bevelEnabled:!!round,bevelSize:round,bevelThickness:round,bevelSegments:2}),k,pose(0,0,z))
}
function torus(k,x,y,z,r,w,rx=0,ry=0,rz=0){add(geo('t'+r+','+w,()=>new T.TorusGeometry(r,w,7,26)),k,pose(x,y,z,rx,ry,rz))}
const navy='192549',ink='111935',dark='353963',cream='fff6dd',white='fffef5',gold='ffb11b',lemon='!fff274',red='ff4432',teal='05cfce',steel='92acbc', sky='40cdff'
const sides=[-1,1]
function bolt(k,x,y,z,s){group(x,y,z,0,0,0,()=>poly(k,[[-.02,.46],[.3,.46],[.04,.09],[.28,.09],[-.24,-.49],[-.07,-.07],[-.3,-.07]],0,.015),s,s,1)}
// Three courier outfits. Front faces negative Z. Each piece has a pivot for animation.
for(let [id,fur,ear,jacket,trim,shoe,hair] of [
 [0,'f58a25','ad4419','1978f0',gold,'ff4631','ed611c'],
 [3,'dfedff','5e659c','8a47e2','14f9da','e23187','7286cd'],
 [1,'424266','181b42','f63352','ffba21','14bcd4','202045'],
 [2,'eed8c2','78566c','06c6c6','ffe247','184498','a97861']
]){
 const muzzle=id===1?'e7bba0':cream
 model('head'+id,()=>{
  for(let s of sides){
   group(s*.348,.28,0,0,s*-13,s*-10,()=>{
    poly(ear,[[-.19,0],[.19,0],[s*.08,.36]],-.17,.23,.052)
    poly(fur,[[-.178,0],[.178,0],[s*.08,.29]],-.218,.07,.028)
    poly('ff9082',[[-.13,.014],[.124,.014],[s*.07,.216]],-.249,.03,.014)
   })
  }
  oval(fur,0,0,0,1.14,1.01,.964,0,0,0,28)
  for(let s of sides){
    oval(fur,s*.29,-.107,-.14,.595,.447,.572,0,0,0,16)
    for(let i=0;i<2;i++)pipe(fur,[s*.41,-.12-i*.1,-.1],[s*(.657-i*.047),-.07-i*.172,-.196],.13,0,7)
    oval(muzzle,s*.193,-.192,-.329,.56,.379,.324,s*10,0,0,20)
    group(s*.223,.021,-.418,0,-s*17,-s*3,()=>{
     oval(ear,0,.013,.004,.283,.36,.108,0,0,0,20)
     oval(white,0,0,-.009,.278,.348,.113,0,0,0,20)
     oval(ink,-s*.022,.005,-.052,.203,.294,.081,0,0,0,20)
     oval('189492',-s*.022,-.023,-.065,.168,.23,.077)
     oval(ink,-s*.022,.018,-.077,.147,.21,.066)
     oval('!ffffff',-s*.022-.037,.071,-.112,.063,.073,.02)
     oval('!ffffff',-s*.022+.041,-.035,-.112,.027,.027,.013)
     oval(ear,0,.211,.075,.192,.055,.071,s*12)
    })
    for(let t=0;t<3;t++)oval(ear,s*(.29+t*.035),-.195+.032*(t%2),-.488+t*.012,.014,.019,.021)
    oval(muzzle,s*.086,-.172,-.45,.258,.185,.155)
    pipe(ink,[0,-.18,-.531],[s*.06,-.228,-.516],.012)
    pipe(ink,[s*.06,-.228,-.516],[s*.134,-.202,-.514],.012,.6)
    for(let j=0;j<2;j++)oval(hair,s*.22,.04+j*.13,.43,.16,.07,.077,s*18)
    // headphones
    cyl(navy,s*.552,-.004,.063,.224,.129,0,0,90,1,24)
    cyl(jacket,s*.625,0,.063,.189,.071,0,0,90,1,24)
    cyl(trim,s*.664,0,.063,.139,.035,0,0,90,1,24)
    cyl(ink,s*.689,0,.063,.105,.034,0,0,90,1,24)
    group(s*.71,0,.06,0,-s*90,0,()=>bolt('!fffc95',0,0,-.007,.16))
  }
  oval(ink,0,-.124,-.532,.145,.083,.089)
  oval('af6770',-.022,-.105,-.574,.052,.019,.012)
  for(let i=-1;i<=1;i++)oval(hair,i*.09,.369,-.287,.043,.162,.097,i*7,50)
  for(let i=0;i<3;i++)oval(fur,(i-1)*.106,.445,-.109,.153,.324-i*.028,.195,i*14-2,-20)
  for(let s of sides)pipe(navy,[s*.565,.04,.126],[s*.49,.245,.224],.066)
  oval(navy,0,.226,.303,1.045,.182,.32,0,0,0,20)
  oval(jacket,0,.242,.314,1.024,.103,.326,0,0,0,20)
 })
 model('body'+id,()=>{
  oval(navy,0,.025,0,.582,.356,.422)
  oval(jacket,0,.314,0,.72,.835,.56,0,0,0,18)
  box(dark,0,.06,0,.641,.132,.505,.056)
  box(trim,0,.112,0,.651,.045,.511,.021)
  box(navy,0,.34,-.272,.072,.45,.026,.011)
  box(white,0,.34,-.29,.022,.45,.012)
  oval(jacket,0,.572,.155,.835,.39,.62)
  oval(trim,0,.59,-.069,.758,.287,.603)
  oval(trim,0,.516,-.115,.665,.205,.554,-8)
  for(let s of sides){
   box(navy,s*.239,.322,-.21,.095,.438,.11,.043,0,0,s*-9)
   box(trim,s*.23,.306,-.266,.108,.072,.029,.012)
   cyl(white,s*.082,.441,-.381,.018,.155,0,0,s*7)
  }
  box(navy,0,.279,.307,.643,.667,.331,.142)
  box(shoe,0,.272,.398,.606,.618,.323,.123)
  box(trim,0,.221,.519,.527,.382,.141,.063)
  for(let s of sides){
   pipe(navy,[s*.244,.435,.584],[s*.244,.12,.584],.01,1,6)
   box(navy,s*.271,.321,.476,.027,.21,.082,.01)
   box(cream,s*.253,.136,.59,.054,.044,.028,.008)
  }
  box(navy,0,.504,.541,.217,.065,.12,.022)
  box(ink,0,.37,.596,.478,.036,.018,.009)
  box(trim,.152,.332,.617,.044,.096,.032,.01)
  cyl(navy,0,.178,.596,.142,.029,90)
  bolt(lemon,0,.18,.617,.232)
 })
 model('arm'+id,()=>{
  oval(jacket,0,-.149,0,.289,.481,.309,0,0,0,16)
  cyl(trim,0,-.286,0,.137,.068)
  oval(jacket,0,-.377,-.036,.26,.26,.281)
  cyl(navy,0,-.434,-.069,.123,.102,24)
  oval(muzzle,0,-.536,-.123,.242,.247,.267)
  oval(fur,0,-.488,-.21,.14,.158,.145)
  for(let j=-1;j<=1;j++)pipe(ear,[j*.044,-.571,-.249],[j*.046,-.604,-.229],.006,1,5)
 })
 model('leg'+id,()=>{
  oval(dark,0,-.154,0,.295,.463,.324)
  cyl(navy,0,-.285,0,.137,.123)
  cyl(trim,0,-.274,0,.141,.035)
 })
 model('shoe'+id,()=>{
  cyl(navy,0,-.082,.032,.122,.259,-16)
  cyl(white,0,-.132,.046,.132,.113,-16)
  box(shoe,0,-.223,-.013,.305,.237,.393,.089)
  box(cream,0,-.286,-.066,.338,.139,.547,.062)
  box(navy,0,-.347,-.066,.326,.049,.54,.024)
  box(shoe,0,-.236,-.139,.345,.142,.42,.069)
  box(white,0,-.227,-.304,.314,.127,.137,.059)
  box(trim,0,-.217,.182,.184,.074,.023)
  for(let i=0;i<2;i++)box(white,0,-.135-i*.031,-.135-i*.071,.211,.03,.046,.012,21)
  for(let s of sides)box(trim,s*.17,-.226,-.015,.018,.058,.217,0,16)
  for(let j=0;j<5;j++)box('9ca1a0',0,-.367,-.28+j*.095,.29,.013,.028)
  for(let s of sides)for(let j=0;j<3;j++)box(cream,s*.166,-.269,-.191+j*.075,.013,.026,.045)
 })
 model('tail'+id,()=>{
  const path=[[0,0,0],[.185,.01,.22],[.405,.076,.356],[.557,.214,.409],[.633,.378,.433],[.643,.492,.42]]
  for(let j=0;j<5;j++){let k=[fur,hair,fur,hair,muzzle][j];pipe(k,path[j],path[j+1],.081+j*.006,1.08);oval(k,...path[j+1],.175+j*.014,.175+j*.014,.175+j*.014)}
 })
}
// Nova, Arham's original helmeted courier. The same body rig fits either runner.
model('nova',()=>{
 const skin='c6794c',ink2='251633'
 oval(skin,0,-.055,0,.909,.968,.868,0,0,0,26)
 oval(ink2,0,.071,.048,1.013,1.017,1.024,0,0,0,24)
 oval(skin,0,-.126,-.192,.918,.776,.718,0,0,0,24)
 for(let s of sides){
  oval(skin,s*.445,-.15,-.05,.163,.245,.165)
  group(s*.197,-.097,-.509,0,-s*18,0,()=>{
   oval(ink2,0,.021,.01,.216,.255,.066)
   oval(white,0,0,0,.223,.252,.06)
   oval(ink,-s*.017,.006,-.02,.139,.235,.059)
   oval('!ffffff',-s*.021-.021,.044,-.052,.042,.048,.019)
   oval(ink2,0,.164,.021,.171,.047,.061,s*14)
  })
  cyl(navy,s*.474,0,0,.173,.119,0,0,90)
  cyl(teal,s*.54,0,0,.126,.057,0,0,90)
 }
 oval('b45940',0,-.22,-.529,.121,.082,.079)
 oval(ink2,0,-.326,-.49,.234,.108,.047)
 oval(cream,0,-.305,-.509,.182,.045,.027)
 oval(navy,0,.321,.006,1.178,.759,1.19,0,0,0,28)
 oval(teal,0,.331,0,.274,.776,1.21,0,0,0,24)
 oval(navy,0,.223,-.244,1.183,.157,1.005)
 oval(teal,0,.235,-.254,1.147,.126,1.045)
 for(let s of sides){
  group(s*.232,.382,-.514,0,s*-19,0,()=>{
   box(ink,0,0,0,.493,.336,.166,.08)
   box('288dcc',0,0,-.078,.404,.263,.079,.037)
   box('86e9fc',-.031,.032,-.124,.099,.19,.013,0,0,0,-27)
  })
 }
 for(let j=-2;j<=2;j++)oval(ink2,j*.139,.129+.049*Math.sin(j*3),-.478+.025*j*j,.277,.236,.264)
})
model('panda',()=>{
 for(let s of sides){
  oval(cream,s*.402,.353,.014,.393,.408,.221,s*-16)
  oval('4a2736',s*.422,.357,-.071,.292,.309,.13)
 }
 oval('bd3926',0,0,0,1.226,1.002,1.022,0,0,0,24)
 for(let s of sides){
  oval(cream,s*.32,-.126,-.271,.512,.445,.347,s*13)
  oval('552533',s*.228,-.095,-.412,.25,.446,.191,s*24)
  oval(ink,s*.198,-.016,-.511,.175,.238,.074)
  oval(white,s*.198-.031,.04,-.551,.055,.071,.044)
  oval(cream,s*.217,.208,-.423,.214,.094,.08,s*16)
 }
 oval(cream,0,-.182,-.445,.526,.342,.296)
 oval(ink,0,-.126,-.594,.149,.095,.069)
 oval('e7405a',0,-.238,-.574,.104,.098,.03)
 box(navy,0,.196,.441,.712,.163,.107,.047)
 box(gold,0,.203,.501,.326,.087,.039,.015)
})
model('bot',()=>{
 box('e0ebff',0,0,0,1.13,.97,.994,.278)
 box(navy,0,-.036,-.311,1.14,.691,.577,.232)
 for(let s of sides){
  cyl(gold,s*.572,.011,0,.219,.148,0,0,90)
  cyl(navy,s*.642,.011,0,.15,.108,0,0,90)
  box('!5fffea',s*.209,.021,-.601,.105,.237,.037,.017)
  pipe('!5fffea',[s*.109,-.132,-.611],[0,-.196,-.611],.019)
 }
 for(let i=-1;i<=1;i++)box('3787af',0,.094*i,.503,.54,.05,.028,.011)
 cyl(navy,0,.54,0,.032,.18)
 oval(red,0,.669,0,.153,.153,.153)
})
model('bunny',()=>{
 for(let s of sides){
  oval('faeefd',s*.265,.519,0,.321,.782,.267,s*-12)
  oval('ff98b5',s*.268,.567,-.099,.178,.61,.113,s*-12)
 }
 oval('faeefd',0,-.042,0,1.121,.955,.977,0,0,0,24)
 for(let s of sides){
  oval('292644',s*.217,-.04,-.433,.159,.242,.1)
  oval(white,s*.217-.019,.025,-.483,.057,.062,.05)
  oval('ffa1a1',s*.332,-.168,-.367,.174,.082,.051)
  oval(white,s*.083,-.213,-.406,.251,.218,.183)
  pipe(ink,[0,-.201,-.511],[s*.098,-.252,-.5],.014)
  cyl('ef479b',s*.523,-.015,0,.194,.116,0,0,90)
 }
 oval('da306b',0,-.169,-.51,.117,.081,.071)
 oval('ff60ad',0,.247,.262,.975,.118,.309)
})
model('orbit',()=>{
 oval('eef3ff',0,.014,0,1.208,1.195,1.135,0,0,0,26)
 oval(navy,0,0,-.186,1.18,1.056,1.037,0,0,0,26)
 oval('f69400',0,0,-.234,1.106,.993,1.01,0,0,0,26)
 oval('ffcc38',0,.109,-.292,.989,.735,.934,0,0,0,24)
 oval('!fff5cc',-.222,.255,-.669,.236,.141,.113,24)
 for(let s of sides){
  cyl('d23436',s*.56,0,0,.228,.131,0,0,90)
  cyl(cream,s*.615,0,0,.146,.119,0,0,90)
 }
 box(navy,0,.002,.553,.536,.281,.091,.044)
 for(let i=-1;i<=1;i++)box('!5efeea',i*.128,.012,.605,.084,.175,.024)
})
// Rail fleet, track and hazards.
for(let [name,livery,highlight] of [['ruby','ff3825','ff9855'],['aqua','03b9cb','41f2df'],['express','ff701a','ffdf44']]){
 model(name,()=>{
  const x=1.431
  box(navy,0,.4,8,2.51,.74,15.75,.23)
  box('e7faff',0,1.99,8,2.85,2.95,15.88,.38)
  box(livery,0,1.03,8,2.89,1.25,16,.29)
  box(livery,0,2.421,8,2.93,2.104,16.07,.48)
  box('f2fbff',0,3.444,8,2.54,.168,15.6,.08)
  box('8da8b7',0,3.523,8,1.74,.019,14.5)
  for(let z of [2.1,6.2,10.3,14.1]){
   box('697d8b',0,3.57,z,1.37,.081,.99,.035)
   box('a4b4c0',0,3.641,z,1.3,.12,.93,.04)
   for(let k=-3;k<=3;k++)box('415264',k*.168,3.71,z,.087,.019,.72)
  }
  for(let i=0;i<11;i++)box('d0e8f1',0,3.541,1.055+i*1.34,1.815,.023,.143)
  for(let j=0;j<2;j++)group(0,0,j*16,0,j*180,0,()=>{
   box('172745',0,2.327,.041,2.58,1.81,.36,.176)
   box('24577c',0,2.229,-.102,2.299,1.064,.126,.062)
   box('3e7da3',0,2.472,-.166,2.16,.474,.016)
   for(let s of sides){
    group(s*.657,2.348,-.18,0,0,-24,()=>{
     box('5894b3',0,0,0,.192,.764,.012)
     box('5894b3',.158,0,0,.057,.764,.012)
    })
    box(ink,s*.562,1.775,-.199,.795,.036,.029,0,0,0,6)
    box(cream,s*.878,1.149,-.034,.887,.425,.153,.069,0,0,s*11)
    box(ink,s*.879,1.161,-.094,.763,.316,.136,.066,0,0,s*11)
    for(let j=0;j<2;j++){
     cyl('!ffca4c',s*(.727+j*.31),1.147+j*.06,-.176,.122-j*.031,.04,90)
     cyl('!fffed7',s*(.727+j*.31),1.147+j*.06,-.203,.092-j*.023,.018,90)
    }
    box('!ff6422',s*1.039,2.94,-.116,.151,.074,.065,.03)
   }
   box('142645',0,2.239,-.183,.077,1.114,.033)
   box(ink,0,2.973,-.149,1.199,.259,.082,.034)
   for(let i=-4;i<=4;i++)for(let h=0;h<2;h++)box('!ffbb36',i*.117,2.933+h*.071,-.195,.081,.044,.01)
   box(navy,0,.546,-.041,2.43,.393,.276,.127)
   box(ink,0,.515,-.185,.813,.36,.195,.046)
   for(let i=-1;i<=1;i++)box(steel,0,.52+i*.083,-.286,.537,.031,.034)
   cyl(navy,0,1.292,-.048,.24,.117,90)
   bolt(lemon,0,1.282,-.123,.359)
  })
  for(let s of sides){
   box(highlight,s*1.46,1.319,8,.056,.158,15.18)
   box('e5f6f7',s*1.46,1.58,8,.056,.41,15.26)
   box(ink,s*1.453,2.293,8,.058,1.138,15.27)
   for(let i=0;i<12;i++){
    let z=1.14+1.246*i
    if(i===1||i===5||i===10){
     box(steel,s*1.49,1.759,z,.064,2.499,1.217)
     box(cream,s*1.524,1.759,z,.022,2.39,1.124)
     for(let t of sides)box('315578',s*1.54,2.23,z+t*.27,.024,.975,.447)
     box(navy,s*1.558,1.764,z,.022,2.402,.043)
    }else{
     box('237197',s*1.494,2.298,z,.072,.935,1.084,.034)
     box('4596b9',s*1.536,2.504,z,.018,.477,1.024)
     box('91ceda',s*1.55,2.381,z,.01,.759,.112,0,25)
     box('b4d5d9',s*1.548,2.666,z,.01,.065,.96)
     box('162d45',s*1.549,1.871,z,.022,.073,1.01)
     box('345469',s*1.543,2.31,z+.322,.018,.925,.043)
    }
   }
   for(let z of [1,2,13,14]){
    cyl(ink,s*1.154,.366,z,.361,.21,0,0,90,1,16)
    cyl('515d68',s*1.268,.366,z,.25,.038,0,0,90,1,16)
    cyl('a8b6bb',s*1.294,.366,z,.102,.023,0,0,90,1,12)
   }
   for(let z of [3.2,8,12.8]){
    box('647281',s*1.238,.43,z,.28,.48,1.3,.06)
    for(let i=-2;i<=2;i++)box('283746',s*1.392,.43,z+i*.19,.045,.31,.068)
   }
  }
 })
}
model('ramp',()=>{
 group(0,1.7,-3,-30.48,0,0,()=>{
  box('42577a',0,-.09,0,2.64,.231,7.02,.097)
  for(let s of sides){
   box(gold,s*1.18,.021,0,.194,.121,7.014)
   for(let j=0;j<4;j++)box('!85fff6',s*.433,.047,-2.3+j*1.52,1.063,.035,.327,0,0,s*31)
  }
 })
})
function striped(y,h){
 box(white,0,y,0,2.594,h,.214,.042)
 for(let i=-2;i<3;i++)box(red,i*.48,y,-.112,.233,h*.99,.019,0,0,0,-23)
}
for(let high of [true,false])model(high?'gate':'fence',()=>{
 let y=high?1.88:.751
 for(let s of sides){
  box('49526c',s*1.145,y*.5,0,.177,y,.177)
  box(ink,s*1.145,.097,0,.432,.19,.603,.061)
  cyl('!ff7125',s*1.09,y+.36,0,.112,.221)
 }
 box(navy,0,y,0,2.699,.626,.249,.111)
 group(0,0,-.051,0,0,0,()=>striped(y,.434))
 if(high){
  box(navy,0,2.453,0,2.694,1.1,.324,.134)
  for(let i=-1;i<=1;i++)for(let s of sides)box(lemon,.739*i+s*.131,2.367,-.187,.157,.46,.052,.02,0,0,-s*45)
 }else striped(.322,.27)
})
model('coin',()=>{
 cyl('be741d',0,0,0,.358,.123,90,0,0,1,36)
 for(let i=0;i<24;i++){
  let a=i*Math.PI/12
  box('ffe092',Math.cos(a)*.35,Math.sin(a)*.35,0,.028,.042,.097,0,0,i*15)
 }
 for(let s of sides){
  cyl('ffc243',0,0,s*.067,.323,.019,90,0,0,1,36)
  torus('ffdf65',0,0,s*.078,.319,.04);torus('c27b16',0,0,s*.09,.266,.012)
  bolt('!fff994',0,0,s*.083,.519)
 }
})
model('magnet',()=>{
 torus('!ffd86e',0,0,0,.58,.037);cyl(navy,0,0,0,.553,.13,90)
 cyl('ed9b26',0,0,-.09,.4,.08,90,0,0,1,32)
 torus('ffdb67',0,0,-.15,.33,.031)
 bolt('!fff5a8',0,0,-.19,.61)
})
model('shield',()=>{
 torus('!3ffeff',0,0,0,.58,.037);cyl(navy,0,0,0,.55,.13,90)
 poly('06e6ff',[[-.32,.24],[0,.36],[.32,.24],[.257,-.128],[0,-.354],[-.257,-.128]],-.125,.05,.02)
 bolt(white,0,0,-.17,.473)
})
model('spark',()=>poly('!fff893',[[0,1],[.219,.222],[.85,0],[.209,-.234],[0,-1],[-.179,-.215],[-.811,0],[-.185,.22]],0,.01))
model('ring',()=>torus('!69fcfa',0,0,0,.99,.022))
model('dust',()=>oval('!f4dcc1',0,0,0,1,1,1))
model('goldParticle',()=>oval('!ffdc70',0,0,0,1,1,1,0,0,0,6))
model('shadow',()=>cyl('373952',0,0,0,.5,.005,0,0,0,1,26))
model('track',()=>{
 box('726c80',0,-.248,6,11.7,.253,12)
 for(let l=-1;l<=1;l++){
  let x=l*3.35
  box('59566b',x,-.124,6,2.608,.053,12)
  for(let j=0;j<12;j++){
   box('ac7959',x,-.103,j+.25,2.384,.108,.287)
   for(let s of sides)box('524859',x+s*.793,-.047,j+.25,.321,.043,.212)
  }
  for(let s of sides){
   box('3b425a',x+s*.754,-.056,6,.186,.114,12)
   box('d6ddec',x+s*.754,.001,6,.131,.036,12)
  }
 }
 for(let s of sides){
  box('b5b1b3',s*5.72,.06,6,1.206,.41,12)
  box('ffbc3b',s*5.327,.27,6,.172,.025,12)
  box('384976',s*6,.892,6,.109,.174,12)
  box('55668a',s*6,.55,6,.086,.087,12)
  for(let i=0;i<4;i++)box('425478',s*6,.53,1+3*i,.149,.947,.186)
 }
})
// Coastal metro line
model('railDetail',()=>{
 for(let l=-1;l<=1;l++){
  let x=l*3.35
  for(let j=0;j<12;j++){
   for(let s of sides){
    box('534438',x+s*.78,-.051,j+.25,.286,.052,.213)
    cyl('a9aeb2',x+s*.78,.001,j+.328,.04,.037,0,0,0,1,6)
   }
  }
  for(let j=0;j<50;j++){
   let px=x+Math.sin(j*67.1+l*13)*1.215, z=(j*1.618+l+3)%12
   if(Math.abs(Math.abs(px-x)-.754)<.13)continue
   box(['80796e','a29a8d','4a535b','6e655b','c2ac93'][j%5],px,-.074,z,.09+j%4*.055,.034,.10+j%3*.04,0,0,j*77)
  }
 }
 for(let k=0;k<12;k++)for(let s of sides){
  box('80878b',s*5.78,.268,k+.5,1.02,.024,.025)
  box('909393',s*5.77,.268,k+.5,.025,.024,.97)
 }
})
model('sidewalk',()=>{
 box('89949b',0,-.04,0,5.0,.22,9)
 box('afb5b4',1.7,.10,0,1.53,.18,9)
 box('353e48',-.76,.086,0,3.0,.025,9)
 for(let k=-1;k<=1;k++)box('e3c9a1',-.78,.102,k*3,.073,.008,1.48)
 for(let j=-4;j<=4;j++)box('8a989c',1.7,.197,j,.014,.01,.92)
 for(let z of [-3.3,3.2]){
  box('54585d',1.5,.35,z,.73,.36,1.12,.055)
  box('c1bab0',1.5,.53,z,.87,.14,1.21,.05)
  for(let i=0;i<5;i++)oval(['418d67','608c50','8fb65a'][i%3],1.5+.17*Math.sin(i*12),.72+.14*(i%2),z-.4+i*.2,.59,.56,.57,0,0,0,7)
 }
})
model('avenue',()=>{
 for(let s of sides){
  box('a1a8a9',s*.09,.40,0,.18,.8,1.72,.025)
 }
 box('385264',0,.83,0,1.81,.16,.51,.06)
 box('dde5e3',0,.84,-.09,1.81,.079,.06)
 box('465660',0,.53,-.41,1.7,.11,.09)
 box('c4b19a',0,.48,-.033,1.68,.09,.6,.035)
})
model('water',()=>{
 box('!38c6d7',0,-4,20,260,.02,215)
 for(let i=0;i<68;i++)box('!a3f3e5',Math.sin(i*144)*52,-3.974,(i*37)%75,1+i%6,.01,.22)
})
model('cloud',()=>{
 for(let [x,y,z,w] of [[-4,0,0,5],[0,1,1,7],[3,0,0,5],[5,-.52,1,3]])oval('!fff9ec',x,y,z,w,w*.68,3)
})
model('skyline',()=>{
 for(let i=0;i<22;i++){
  let x=i*5.6-59,h=8+15*(.5+.5*Math.cos(i*16.7)),z=3*Math.sin(i)+Math.abs(x)*-.42
  box(['859eca','86c3dc','87add2','b2cce9'][i%4],x,h*.5-4,z,5.33,h,6.7)
  box('b2cee4',x,h-3.45,z,4,1.175,4)
  for(let j=0;j<4;j++)box('7291c2',x,h-5.5-j*2,z-3.369,4.138,.625,.035)
  if(i%3===0)cyl('becee9',x,h-1.25,z,.118,4)
 }
})
model('palm',()=>{
 pipe('96523d',[0,-2,0],[-.334,3.159,0],.338,.715)
 pipe('b77247',[-.334,3.135,0],[.1,5.5,0],.252,.62)
 for(let j=0;j<9;j++)cyl('bd9469',-.16+.025*j,.08+j*.51,0,.29-j*.009,.047,0,0,-3,1,10)
 for(let i=0;i<13;i++)group(.1,5.459,0,0,i*137,0,()=>{
  const k=['128755','60bd37','24ab63','96d938'][i%4],h=i%2 ? .926 : .444
  pipe(k,[0,0,0],[.01,h,1.17],.126,3.2,5)
  pipe(k,[.01,h,1.17],[0,h*.65,2.134],.395,.72,5)
  pipe(k,[0,h*.65,2.134],[0,h*.51-.613,2.59],.29,0,5)
 })
 for(let i=0;i<3;i++)oval('feb224',.1+i*.13,5.232,-.194+i*.205,.456,.632,.411)
})
for(let id=0;id<5;id++)model('block'+id,()=>{
 let k=['ffc857','ff9582','60d1c6','ffdfb6','90bef4'][id], accent=[red,'ff553d','026ab2','ff694c','6f54ba'][id],h=[10,7,13,10,16][id]
 box(k,0,h*.5-2,0,7,h+4,9.05)
 for(let y of [3.176,h]){
  box(cream,0,y,0,7.43,.382,9.42)
  box(accent,0,y-.29,0,7.241,.18,9.177)
 }
 box(cream,0,h+.6,0,4.411,1.119,6.7)
 box('7d8a8c',0,h+1.2,0,4.6,.13,6.88,.03)
 for(let j=0;j<3;j++)box('8c969c',-1.28+j*1.15,h+1.5,-1.46,.86,.49,.96,.045)
 for(let j=0;j<Math.round((h-4)/3);j++)box('c2b7a3',3.517,3.87+j*3,0,.106,.12,9.03)
 box('b1ada5',3.552,1.267,0,.095,2.87,.14)
 box('b1ada5',3.552,1.267,1.41,.095,2.87,.14)
 box('b1ada5',3.552,1.267,-1.41,.095,2.87,.14)
 for(let j=0;j<Math.round((h-4)/3);j++)for(let i=-1;i<2;i++){
  let y=5.2+j*3,z=i*2.654
  box(cream,3.513,y,z,.222,2.435,1.987)
  box('285780',3.635,y,z,.071,2.05,1.666)
  box('5098ba',3.68,y-.245,z,.024,1.459,1.592)
  box('a7c9dc',3.694,y,z,.029,2,.082)
  box('dcd8ce',3.714,y+.04,z,.036,.067,1.66)
  box('94c1c6',3.701,y+.69,z-.28,.011,.29,.73)
  box(white,3.768,y-1.123,z,.534,.198,2.135)
  if(j%2===0){
   box('3b5061',3.997,y-.86,z,.048,.44,1.94)
   for(let t=-2;t<=2;t++)box('a9b9b6',4.026,y-.84,z+t*.396,.054,.49,.045)
  }
  if(j%2===0)box('76b331',3.861,y-.88,z,.331,.318,1.814)
 }
 for(let i=-1;i<2;i++)box('28527d',3.511,1.234,2.845*i,.162,2.983,2.566)
 for(let i=-5;i<=5;i++){
  box(i%2?accent:cream,4.123,2.866,i*.789,1.502,.18,.791,0,0,0,-16)
  box(i%2?accent:cream,4.805,2.559,i*.789,.142,.397,.791)
 }
 for(let s of sides){
  box(cream,0,h*.5,s*4.539,6.669,h-.9,.134)
  for(let i=0;i<3;i++)box('4b82a9',0,h-2.175-i*2.73,s*4.644,5.389,1.526,.112)
 }
})
model('garden',()=>{
 box('c3b392',0,-1.6,0,8,3.6,9)
 for(let i=0;i<8;i++){
  let a=1.486+.74*Math.sin(i*41)
  oval(['1e9c5f','71c73b','a5d63e'][i%3],2+.4*Math.cos(i),.479,i-3.5,2.32,a,2.268,0,0,0,8)
 }
})
model('light',()=>{
 cyl('294871',0,2.39,0,.091,4.87);cyl(navy,0,.556,0,.209,.83)
 pipe(navy,[0,4.8,0],[1,5.142,0],.089)
 box(steel,1.178,5.09,0,.942,.235,.38,.086)
 box('!fff9bd',1.186,4.985,0,.849,.084,.339)
 box(red,.241,3.318,0,.569,1.643,.057)
 bolt(white,.246,3.452,-.058,.786)
})
model('arch',()=>{
 for(let s of sides){
  box('23748b',s*5.768,3.384,0,.383,6.722,.535)
  box(cream,s*5.758,.833,0,.583,1.276,.651)
  box('58bac8',s*4.816,5.808,0,.326,2.744,.435,0,0,0,s*-46)
  box(navy,s*4.347,5.455,-.223,.498,1.154,.376,.155)
  for(let j=0;j<2;j++)cyl(j?'!80ff89':'503449',s*4.347,5.205+.47*j,-.446,.149,.096,90)
 }
 box('224e75',0,6.571,0,12.59,.393,.648)
 box('50c7be',0,6.82,0,12.608,.16,.656)
 for(let i=-8;i<=8;i++){
  let x=i*.621,y=6.43-.725*Math.cos(x*.312)
  pipe(navy,[x,y,0],[x+.624,6.43-.725*Math.cos((x+.624)*.312),0],.015,1,5)
  poly([gold,red,teal,cream][(i+8)%4],[[x,y],[x+.452,y],[x+.223,y-.568]],-.047)
 }
})
model('blimp',()=>{
 oval('f9f3dc',0,0,0,11,4.4,4.42,0,0,0,20)
 oval('ff513c',0,.018,0,11.18,2.321,4.468,0,0,0,22)
 box(navy,-.7,-2.06,0,2.814,.86,1.466,.28)
 box('4db2d3',-.73,-2.01,-.705,1.881,.316,.069)
 poly(red,[[3.27,.151],[5.41,3.111],[6.563,3.111],[5.96,0],[6.563,-3],[5.41,-3],[3.1,0]],-.247,.584)
 bolt(white,0,0,-2.297,2.176)
})
model('sky',()=>box('!ffffff',0,0,0,300,300,300))
let bytes=[]
function push(n,method='UInt32LE',size=4){let buf=Buffer.alloc(size);buf['write'+method](n);bytes.push(buf)}
push(Object.keys(models).length)
for(let [name,{v,i}] of Object.entries(models)){
 push(name.length);bytes.push(Buffer.from(name));push(v.length);push(i.length)
 let b=Buffer.alloc(16*v.length+i.length*2)
 v.forEach(([x,y,z,r,g,bl],j)=>{let p=j*16;b.writeFloatLE(x,p);b.writeFloatLE(y,p+4);b.writeFloatLE(z,p+8);b[p+12]=r;b[p+13]=g;b[p+14]=bl;b[p+15]=255})
 i.forEach((index,j)=>b.writeUInt16LE(index,v.length*16+j*2))
 bytes.push(b)
}
let bundle=Buffer.concat(bytes)
fs.writeFileSync(out+'models.bytes',bundle)
console.log('Models',Object.keys(models).length,'Bytes',bundle.length)
