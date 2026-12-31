// The standalone preview shares the C# simulation, scene composition and HUD.
// This small source transform supports the deliberately limited C# subset in RunGame.
import fs from 'node:fs'
const read=path=>fs.readFileSync(path,'utf8'), dir='Assets/MetroDash/Resources/MetroDash/'
let src=read('Assets/MetroDash/Scripts/RunGame.cs')
function translate(name){
 let code=src.split('public sealed class '+name)[1].split('\n    }')[0]
 let fields=new Set(),lines=code.split('\n'),result=[]
 for(let l of lines){
  let fn=l.match(/^        public (?:\w+ )?(\w+)\((.*)\)$/)
  if(fn){fields.add(fn[1]);result.push('        '+(fn[1]===name?'constructor':fn[1])+'('+fn[2].replace(/\b(?:int|double|bool|string|IPlatform) /g,'')+')');continue}
  let def=l.match(/^        public [\w<>]+ (.*);$/)
  if(def){
    for(let fld of def[1].split(', ')){
      let [key,value]=fld.split(' = ');fields.add(key)
      result.push('        '+key+' = '+(value||'0')+';')
    }
    continue
  }
  result.push(l)
 }
 return 'class '+name+result.join('\n').replace(/new List<Item>\(\)/g,'[]').replace(/\(int\)/g,'')
  .replace(/\b(int|double|string|bool|Item) (\w+) =/g,'let $2 =')
  .replace(/\.Add\(/g,'.push(').replace(/\.Clear\(\)/g,'.length = 0')
  .replace(/\.RemoveAt\(j\)/g,'.splice(j,1)').replace(/\.(Length|Count)\b/g,'.length')
  .replace(/Math\.(\w+)/g,(_,attr)=>'Math.'+attr.toLowerCase())
  .replace(/"[^"]*"|\/\/[^\n]*|\b\w+\b/g,(t,idx,str)=>fields.has(t)&&t!==name&&str[idx-1]!=='.'&&str[idx+t.length]!=='('?'this.'+t:t)
  .replace(/(?<![.\w])([A-Z]\w+)\(/g,(t,k,idx,str)=>fields.has(k)&&!str.slice(0,idx).endsWith('        \n')&&!/^        $/.test(str.slice(str.lastIndexOf('\n',idx)+1,idx))?'this.'+t:t)
  .replace(/^        this\.(\w+) =/gm,'        $1 =')
  +'\n}\n'
}
let game=translate('Item')+translate('RunGame')
fs.mkdirSync('Build',{recursive:true})
fs.writeFileSync('Build/Game.mjs',game+'\nexport { RunGame, Item };')
let assets={}
for(let [k,v] of Object.entries({models:'models.bytes',atlas:'atlas.bytes',song:'coast.ogg'}))assets[k]=fs.readFileSync(dir+v).toString('base64')
assets.sprites=read(dir+'sprites.txt')
let html=read('Source/Web/shell.html').replace('/*SOFTWARE*/',()=>read('Source/Web/software.js')).replace('/*GAME*/',()=>game).replace('/*ASSETS*/',()=>JSON.stringify(assets))
fs.writeFileSync('Build/MetroDash.html',html)
