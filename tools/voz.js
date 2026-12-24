// confere se frases faladas viram as instruções certas. uso: node tools/voz.js
const fs = require('fs'), vm = require('vm'), R = __dirname + '/..';
vm.runInThisContext(['data.js', 'sim.js', 'voz.js'].map(f => fs.readFileSync(R + '/' + f, 'utf8')).join('\n') + `
;newShift({pos:{g:1,t:1,a:1},cfg:'10',time:9*3600,dens:1,len:0});
const mk=(id,al,num,k,st,ctl)=>({id,al,num:String(num),cs:AIRL[al][1]+' '+num,k,st,ctl,gate:k==='A'?'EDMUS':'NUXEL',rw:k==='A'?'10R':'10L',hp:'G',nav:{m:'x'}});
S.ac=[mk(1,'TAM',8084,'D','hold','t'),mk(2,'GLO',1234,'A','air','a'),mk(3,'AZU',2708,'D','reqtaxi','g'),mk(4,'KLM',794,'D','air','a'),mk(5,'CMP',702,'A','air','t'),mk(6,'TAM',3458,'A','air','a'),mk(7,'GLO',1204,'D','reqpush','g'),mk(8,'BAW',246,'A','air','a'),mk(9,'GLO',1156,'A','air','a'),mk(10,'AZU',6619,'D','reqpush','g')];
const T=[
['TAM 8084, vento 120 graus 8 nós, pista 10 esquerda, autorizado decolagem','1 takeoff'],
['tam oitenta oitenta e quatro alinhe e mantenha pista um zero esquerda','1 lineup'],
['LATAM 8084 autorizado a decolar','1 takeoff'],['TAM 8084 cancele a decolagem mantenha posição','1 cancel stop'],
['Gol 1234 curva à direita proa 030','2 hdg:30:1'],['Gol 1234, curva à esquerda, proa zero três zero, desça para 6000 pés','2 hdg:30:-1 alt:6000'],
['gol doze trinta e quatro reduza para cento e oitenta nós','2 spd:180'],['Gol 1234 voe proa 120 e reduza velocidade 180','2 hdg:120 spd:180'],
['Gol 1234 desça para o nível 100','2 alt:10000'],['Gol 1234 desça e mantenha 7.000 pés','2 alt:7000'],['gol 1234 desça para seis mil','2 alt:6000'],['Gol 1234 mantenha 160 nós','2 spd:160'],
['Gol 1234 autorizado aproximação ILS Y pista 10 direita','2 ils:10R'],['Gol 1234 autorizado ILS 10R','2 ils:10R'],['gol 1234 curva à direita proa 060 mantenha 5000 pés autorizado ILS pista 10 esquerda','2 hdg:60:1 alt:5000 ils:10L'],
['Gol 1234 reassuma a navegação','2 resume'],['Gol 1234 reassuma a navegação, desça via STAR','2 resume viastar'],['gol 1234 desça via chegada','2 viastar'],['gol 1234 contate a torre 132,750 bom pouso','2 tower'],['Gol 1234 chame a torre','2 tower'],
['Gol 1234 voe direto lomen','2 dct:LOMEN'],['Gol 1234 direto golf romeo 283','2 dct:GR283'],['Gol 1234 direto para Lumen','2 dct:LOMEN'],['Gol 1234 cancele a aproximação','2 noils'],['Gol 1234 espere sobre lomen','2 hold'],['Gol 1234 velocidade a seu critério','2 spd:0'],
['Azul 2708 táxi ao ponto de espera golf pista 10 esquerda via yankee, golf','3 taxi:G:Y,G'],['azul 2708 autorizado táxi via bravo hotel','3 taxi::B,H'],['Azul 2708 táxi para hotel','3 taxi:H'],['Azul 2708 dê passagem ao Gol 1234','3 give:2'],['Azul 2708 mantenha posição','3 stop'],['Azul 27 08 prossiga o táxi','3 go'],['Azul 2708 cruze a pista 10 esquerda','3 cross'],
['Gol 1204 autorizado pushback e acionamento','7 push'],['Gol 1204 push back aprovado','7 push'],['Copa 702 vento 100 graus 5 nós pista 10 direita autorizado pouso','5 land'],['Copa autorizado o pouso','5 land'],['Copa 702 arremeta','5 ga'],
['KLM 794 suba para o nível 240','4 alt:24000'],['KLM 794 suba nível dois quatro zero','4 alt:24000'],['klm 794 suba para 13 mil pés','4 alt:13000'],['Speedbird 246 proa 90','8 hdg:90'],['TAM 3458 prova 360','6 hdg:360'],['TAM três quatro cinco oito desça para sete mil e quinhentos pés','6 alt:7500'],
['proa 270','SEL hdg:270'],['TAM 3459 proa 100','6 hdg:100'],['Gol 5678 proa 100','ERRO'],['Gol 1234 proa 400','ERRO'],['Gol 1234 bom dia','ERRO'],['Gol proa 200','ERRO'],
['gol uno uno cinco meia proa uno dois zero','9 hdg:120'],['Gol um um cinco meia desça para nível uno zero zero','9 alt:10000'],['Gol 1 1 5 6 proa 090','9 hdg:90'],['Gol 11 5 meia proa 090','9 hdg:90'],['gol uno uno cinco e meia proa zero nove zero','9 hdg:90'],
['Gol 11 5:30 proa 090','9 hdg:90'],['Gol 11 5 1/2 proa 090','9 hdg:90'],['Gol 11:56 proa 090','9 hdg:90'],['Gol no no cinco meia proa 090','9 hdg:90'],['Vou uno uno cinco meia prova zero nove zero','9 hdg:90'],['Gol, Uno, Uno, 5, meio, proa 090','9 hdg:90'],['hum hum cinco meia proa 090','9 hdg:90'],
['Gol 1.156 reduza velocidade uno oito zero','9 spd:180'],['gol uno uno cinco meia autorizado eles pista uno zero direita','9 ils:10R'],['gol uno dois três quatro proa dois sete zero','2 hdg:270'],['Azul meia meia uno nove autorizado push bag','10 push'],['azul meia meia uno novo autorizado pushback','10 push'],['tam oito zero oito quatro pista uno zero esquerda autorizado decolagem','1 takeoff'],
['Gol 1156 reduza 180 no máximo','9 spd:180']];
let bad=0;for(const [f,e] of T){const r=VOZ.melhor([f],8),g=r.erro?'ERRO':(r.dito?r.a.id:'SEL')+' '+r.cmds.map(c=>{const o=c.o||{};return c.n+(c.n==='taxi'?(o.hp||o.letras?':'+(o.hp||''):'')+(o.letras?':'+o.letras:''):c.n==='hold'?'':o.f?':'+o.f:o.rw?':'+o.rw:o.id?':'+o.id:'v' in o?':'+o.v+(o.turn?':'+o.turn:''):'')}).join(' ');if(g!==e){bad++;console.log('FALHA',f,'| esperado',e,'| veio',g,r.erro)}}
console.log('frases',T.length,'falhas',bad);
/* rota por letras */
newShift({pos:{g:1},cfg:'10',time:9*3600,dens:1,len:0});let n=0;for(let i=0;i<20000&&n<4;i++){step(.25);for(const a of S.ac)if(a.k==='D'){if(a.st==='reqpush')cmd(a.id,'push');else if(a.st==='reqtaxi'&&n<4){n++;const t=Date.now(),L=[['B','G'],['A','G'],['B','H'],['A','B','G']][n-1];if(L.at(-1)==='H')a.hp='H';else a.hp='G';const nl=VOZ.rota(a,L);console.log('via',L.join(),'=>',nl?viaNames(nl).join():'sem rota',Date.now()-t+' ms');cmd(a.id,'taxi')}}}
`);
process.exitCode = 0;
