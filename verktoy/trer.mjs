import { Tree } from '../ezt/src/lib/index.js';
import fs from 'fs';
const B=(o,s,g)=>{s.forEach((v,k)=>o.branch.sections[k]=v);g.forEach((v,k)=>o.branch.segments[k]=v);};
const V=[['bjork','Aspen Medium',[18020,331,77],o=>{o.leaves.count=12;o.leaves.size=3.7;o.branch.children[0]=13;o.branch.start[1]=.36;B(o,[7,3,2,2],[7,3,3,3]);}],
['eik','Oak Medium',[111,222,5],o=>{o.leaves.count=7;o.leaves.size=4.8;B(o,[5,3,2,2],[8,5,3,3]);}],
['furu','Pine Medium',[3,44,9],o=>{o.leaves.count=9;o.leaves.size=3.6;o.branch.children[0]=64;B(o,[7,2,2,2],[7,3,3,3]);}]];
const ut=[];
for(const [n,p,fr,f] of V) fr.forEach((s,i)=>{const t=new Tree();t.loadPreset(p);if(!i&&!globalThis['v'+n]){console.log(n,JSON.stringify(t.options.leaves),JSON.stringify(t.options.branch.children),JSON.stringify(t.options.branch.length),t.options.branch.levels)}t.options.seed=s;f(t.options);t.generate();
 const g=m=>({p:Array.from(m.geometry.attributes.position.array),n:Array.from(m.geometry.attributes.normal.array),uv:Array.from(m.geometry.attributes.uv.array),i:Array.from(m.geometry.index.array)});
 const a=g(t.branchesMesh),b=g(t.leavesMesh);console.log(n,i,'gren',a.i.length/3,'blad',b.i.length/3,'høyde',Math.max(...b.p.filter((_,k)=>k%3==1)).toFixed(1));ut.push({navn:n+i,gren:a,blad:b});});
fs.writeFileSync('traer.json',JSON.stringify(ut));
