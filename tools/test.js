// uso: node tools/test.js  -> roda turnos inteiros em modo automático e confere rotas
const fs=require('fs'),p=require('path'),R=p.join(__dirname,'..');
const m={exports:{}};new Function('module','console',fs.readFileSync(R+'/data.js','utf8')+fs.readFileSync(R+'/sim.js','utf8'))(m,console);const X=m.exports;
// rotas: todo estacionamento sai e chega
if(!process.argv[2]){let bad=[];const names={};
for(const [r,n] of X.D.stands){for(const c of ['10L','28R'])for(const h in X.HP[c]){const q=X.route(n,null,X.HP[c][h]);if(!q)bad.push('dep '+r+'>'+c+h);else names[c+h]=X.viaNames(q).join(' ')}
 for(const w in X.EXITS)for(const e of X.EXITS[w]){const q=X.route(e[0],X.RW[w].crs,n,{cross:['10L','10R']});if(!q)bad.push('arr '+w+e[1]+'>'+r);else if(r==='209')names[w+e[1]]=X.viaNames(q).join(' ')}}
const g={};bad.forEach(b=>{const k=b.split('>')[0];g[k]=(g[k]||0)+1});console.log('rotas impossiveis',bad.length,bad.length<12?bad:g);console.log(names);}
const A=process.argv[2];for(const [cfg,h,pos] of A?[JSON.parse(A)]:[]){
 const t0=Date.now();X.newShift({pos,cfg,time:h*3600,dens:1,len:0});let gh=0,maxG=0,maxQ=0,stuck={};
 for(let i=0;i<3600*2*(+process.argv[3]||1);i++){X.step(.5);const S=X.S;if(i%4==0)S.ac.forEach(a=>{if(a.blk)a._b=S.ac.find(b=>b.id==a.blk)});S.log.forEach(l=>{if(!l._p){l._p=1;if(/arremetendo/.test(l.x)){const a=S.ac.find(a=>a.id==l.id);if(a)console.log('  GA',X.clock(l.t),l.x,a.ils,X.rwDist(a,a.rw).map(z=>z.toFixed(2)),a.alt|0,S.ac.filter(b=>b!==a&&['land','exit','lineup','lined','roll'].includes(b.st)).map(b=>[b.cs,b.st,b.rw,b.v.toFixed(0),b.atHold,Math.round(b.x),Math.round(b.y),b.s|0,b.lim|0,JSON.stringify(b.hs)].join(' ')))}}});if(i%20==0){S.ac.forEach(a=>{if(a.ghost>S.t&&!a._g){a._g=1;gh++;const b=a._b;console.log('  impasse',X.clock(S.t),a.cs,a.st,a.rw,a.hp,Math.round(a.x),Math.round(a.y),'h'+Math.round(a.h),'por',b&&[b.cs,b.st,b.hp,Math.round(b.x),Math.round(b.y),'h'+Math.round(b.h),b.blk==a.id?'mutuo':'',b.atHold].join(' '))}if(a.v<.3&&['taxi','push','exit','reqpush','lineup'].includes(a.st)){a._s=(a._s||0)+10;if(a._s>900&&!stuck[a.id])stuck[a.id]=a.cs+' '+a.st+' '+a.blk+' '+X.clock(S.t)}else a._s=0;});maxG=Math.max(maxG,S.ac.filter(a=>['taxi','push','exit','hold','reqtaxi'].includes(a.st)).length);maxQ=Math.max(maxQ,S.ac.filter(a=>a.st=='hold').length)}
  if(S.over){console.log('OVER',S.over);break}}
 const S=X.S,c={};S.ac.forEach(a=>c[a.st]=(c[a.st]||0)+1);
 console.log(cfg,h+'h',JSON.stringify(pos),JSON.stringify(S.st),'score',S.score,'impasses',gh,'maxSolo',maxG,'maxFila',maxQ,'final',JSON.stringify(c),'filaVoos',S.q.length,(Date.now()-t0)+'ms');console.log('  parados>15min',Object.values(stuck).slice(0,6))}
