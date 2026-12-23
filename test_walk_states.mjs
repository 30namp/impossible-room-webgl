import fs from 'node:fs';import vm from 'node:vm';
const html=fs.readFileSync('index.html','utf8');
const src=html.slice(html.indexOf('const GALLERY = 0, FOREST = 1;'), html.indexOf('function step('));
const resolve=vm.runInNewContext(src+'\nresolveMovement');
for(const [name,x,z,w,speed,duration] of [['enter',0,-4.3,0,1.5,8],['return',0,6.6,1,-1.45,8],['blocked',1.25,-2.6,0,1.5,6]]){
 let p=[x,1.68,z], worldId=w;
 const frames=[];
 for(let i=0;i<duration*24;i++){
   const next=[p[0],p[1],p[2]+speed/24];
   const r=resolve(p,next,worldId);p=r.p;worldId=r.w;
   frames.push({p,look:[p[0],1.68,p[2]+Math.sign(speed)*9],w:worldId})
 }
 if(name==='blocked' && (frames.some(f=>f.w!==0)||frames.at(-1).p[2]>.01))throw Error('failed wall test');
 if(name==='enter' && frames.at(-1).w!==1)throw Error('failed forward test');
 if(name==='return' && frames.at(-1).w!==0)throw Error('failed reverse test');
 fs.writeFileSync('proof/movement_'+name+'.json',JSON.stringify(frames));
 console.log(name,frames[0],frames.at(-1));
}
