// "jogador" que so aperta o botao sugerido, com atraso de reacao. uso: node tools/bot.js '{"g":1}' 10 9
const fs=require('fs'),R=__dirname+'/..';const m={exports:{}};new Function('module','console',fs.readFileSync(R+'/data.js','utf8')+fs.readFileSync(R+'/sim.js','utf8'))(m,console);const X=m.exports;
const pos=JSON.parse(process.argv[2]),cfg=process.argv[3],h=+process.argv[4];X.newShift({pos,cfg,time:h*3600,dens:1,len:0});const C=X.CFG[cfg],why={},wait={};
for(let i=0;i<3600*4*1.2;i++){X.step(.25);const S=X.S;if(S.over){console.log('OVER',S.over,X.clock(S.t));break}
 if(i%20==0)for(const a of S.ac){const n=X.needs(a);if(!n||!S.pos[a.ctl]||S.t-a.w<8)continue;wait[n]=Math.max(wait[n]||0,S.t-a.nw);
  const busy=X.occupied(a.rw,a.id)||X.crossing(X.RW[a.rw].k);
  if(n=='aproximação'||n=='descida')continue;
  if(n=='pushback')X.cmd(a.id,'push');else if(n=='táxi')X.cmd(a.id,'taxi');
  else if(n=='decolagem'){if(!busy&&!X.wakeLeft(a))X.cmd(a.id,'takeoff')}
  else if(n=='cruzar pista'){if(!S.ac.some(b=>['lineup','lined','roll'].includes(b.st)))X.cmd(a.id,'cross')}
  else if(n=='pouso')X.cmd(a.id,'land');else if(n=='descida')X.cmd(a.id,'viastar');else if(n=='subida')X.cmd(a.id,'alt',{v:24000});
  else if(n=='ir à Torre')X.cmd(a.id,'tower');else if(n=='aproximação')X.cmd(a.id,'ils',{rw:C.arr});}
 if(X.S.pos.a&&i%40==0)seq();
}
function left(a){let d=0,x=a.x,y=a.y;const r=X.RW[C.arr];if(a.nav.l&&a.nav.m=='star')for(const f of a.nav.l.slice(a.nav.i)){const p=X.D.fix[f[0]];d+=Math.hypot(p[0]-x,p[1]-y);[x,y]=p}return (d+Math.hypot(r.x-x,r.y-y))/1852}
function seq(){const S=X.S,A=S.ac.filter(a=>a.k=='A'&&a.st=='air'&&a.ctl=='a'||a.k=='A'&&a.st=='air'&&a.ils&&a.ils.loc);
 A.forEach(a=>a.D=a.vec!=null?a.vec+Math.max(0,Math.hypot(a.x-a.vx,a.y-a.vy)/1852):left(a));A.sort((p,q)=>p.D-q.D);
 A.forEach((a,i)=>{if(a.ctl!='a'||S.t-(a.bw||0)<12)return;const L=A[i-1],want=L?(L.wk!='M'?7:5.5):0,gap=L?a.D-L.D:99;const c=(n,o)=>{X.cmd(a.id,n,o);a.bw=S.t};
  if(a.nav.m=='ga')return;
  if(a.vec!=null){if(gap>=want||S.t-a.vt>150){a.vec=null;const f=a.vf;c('dct',{f});c('viastar')}return}
  if(a.ils&&a.ils.loc)return;
  if(!a.via&&!a.ils&&a.nav.m=='star')return c('viastar');
  if(L&&gap<want*.75&&a.D>24&&a.nav.m=='star'&&a.nav.i<a.nav.l.length-1&&!a.ils){a.vec=a.D;a.vx=a.x;a.vy=a.y;a.vt=S.t;a.vf=a.nav.l[a.nav.i+1][0];const h=(a.h+22+(i%2?70:-70)+720)%360;return c('hdg',{v:Math.round(h)||360})}
  const sp=gap<want?(a.D>20?200:180):gap<want+2?220:0;if((a.tSpd||0)!=sp&&a.D<70)return c('spd',{v:sp});
  if(!a.ils&&a.nav.m=='star'&&a.alt<10000&&a.nav.l.length-a.nav.i<=2)return c('ils',{rw:C.arr});
  if(!a.ils&&a.nav.m=='hold')return c('ils',{rw:C.arr});});}
X.S.ev.forEach(e=>why[e.why.replace(/:.*/,'')]=(why[e.why.replace(/:.*/,'')]||0)+1);
console.log(process.argv.slice(2).join(' '),JSON.stringify(X.S.st),X.S.score,JSON.stringify(why));console.log('   espera max',JSON.stringify(wait),X.S.ac.filter(a=>a.st=='air').length,'no ar');
X.S.ev.filter(e=>/separa/.test(e.why)).slice(0,6).forEach(e=>console.log('    ',X.clock(e.t),e.why,Math.round(e.x/1852),Math.round(e.y/1852)));
