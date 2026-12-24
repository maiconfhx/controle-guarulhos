/* Motor da simulação: sem DOM, todo o estado (S) é JSON puro. Unidades: metros, m/s, pés, graus verdadeiros. */
const NM = 1852, KT = 0.514444, MAGVAR = 22, ELEV = 2450;
const rad = d => d * Math.PI / 180, deg = r => (r * 180 / Math.PI + 360) % 360;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const adiff = (a, b) => ((a - b + 540) % 360) - 180;           // quanto somar a b para chegar em a
const brg = (x1, y1, x2, y2) => deg(Math.atan2(x2 - x1, y2 - y1));
const hyp = Math.hypot;
const pad = (n, l = 2) => String(n).padStart(l, '0');
const mag = h => { const m = Math.round((h + MAGVAR + 360) % 360); return m === 0 ? 360 : m; };

/* ---------- frota e companhias ---------- */
const TYPES = { // comprimento, envergadura, esteira, Vapp
  A319: [34, 36, 'M', 132], A320: [38, 36, 'M', 137], A20N: [38, 36, 'M', 136], A321: [44, 36, 'M', 142], A21N: [44, 36, 'M', 141],
  B738: [40, 36, 'M', 143], B38M: [40, 36, 'M', 144], E195: [39, 29, 'M', 131], E295: [41, 35, 'M', 132], B763: [55, 51, 'H', 141],
  B788: [57, 60, 'H', 141], B789: [63, 60, 'H', 145], B77W: [74, 65, 'H', 149], B772: [64, 61, 'H', 140], A332: [59, 60, 'H', 138],
  A339: [64, 64, 'H', 140], A359: [67, 65, 'H', 142], A388: [73, 80, 'J', 140]
};
const AIRL = { // nome, chamada, cor da cauda, frota curta, frota longa, sempre longa
  TAM: ['LATAM', 'TAM', '#e8114b', 'A320 A20N A321 A319 A320 A321', 'B77W B789 A359 B763'], LAN: ['LATAM Chile', 'LAN', '#e8114b', 'A321 A20N A320', 'B789'],
  LPE: ['LATAM Peru', 'LAN Peru', '#e8114b', 'A320', 'B763'], LAP: ['LATAM Paraguay', 'Paraguaya', '#e8114b', 'A320', 'A320'], ARE: ['LATAM Colombia', 'LAN Colombia', '#e8114b', 'A320', 'B763'],
  GLO: ['GOL', 'Gol', '#ff7a00', 'B738 B38M B738', 'B38M'], AZU: ['Azul', 'Azul', '#0a4fb5', 'E295 E195 A20N', 'A339'],
  CMP: ['Copa', 'Copa', '#0b5fa8', 'B738 B38M', 'B38M'], AVA: ['Avianca', 'Avianca', '#d6001c', 'A20N A320', 'A20N'], ARG: ['Aerolíneas', 'Argentina', '#3ba6de', 'B738 B38M', 'B738'],
  BOV: ['BoA', 'Boliviana', '#1b3f8b', 'B738', 'B738'], SKU: ['SKY', 'Sky', '#7b2cbf', 'A20N', 'A21N'], JAT: ['JetSMART', 'Rocksmart', '#c8102e', 'A20N', 'A21N'], DWI: ['Arajet', 'Arajet', '#5b2a86', 'B38M', 'B38M'],
  AAL: ['American', 'American', '#b61f3a', '', 'B77W B772 B789', 1], DAL: ['Delta', 'Delta', '#c01933', '', 'A339 A359 B763', 1], UAL: ['United', 'United', '#0c3f94', '', 'B77W B789 B763', 1],
  ACA: ['Air Canada', 'Air Canada', '#111111', '', 'B789 B77W', 1], AMX: ['Aeroméxico', 'Aeromexico', '#0b2343', '', 'B789', 1], AFR: ['Air France', 'Airfrans', '#002395', '', 'B77W A359', 1],
  KLM: ['KLM', 'KLM', '#00a1de', '', 'B77W B789', 1], BAW: ['British', 'Speedbird', '#1d3c78', '', 'B77W A359', 1], DLH: ['Lufthansa', 'Lufthansa', '#0a1d4d', '', 'A359 B789', 1],
  SWR: ['Swiss', 'Swiss', '#d8232a', '', 'B77W', 1], IBE: ['Iberia', 'Iberia', '#d7192d', '', 'A359 A332', 1], AEA: ['Air Europa', 'Europa', '#0060a9', '', 'B789', 1], TAP: ['TAP', 'Air Portugal', '#00a651', '', 'A339', 1],
  ITY: ['ITA', 'Itarrow', '#1261a0', '', 'A359 A339', 1], THY: ['Turkish', 'Turkish', '#c70a0c', '', 'B77W A359', 1], UAE: ['Emirates', 'Emirates', '#c8102e', '', 'A388 B77W', 1], QTR: ['Qatar', 'Qatari', '#5c0632', '', 'B77W A359', 1],
  ETH: ['Ethiopian', 'Ethiopian', '#1e8c3a', '', 'A359 B788', 1], RAM: ['Royal Air Maroc', 'Royalair Maroc', '#c1121f', '', 'B788', 1], SAA: ['South African', 'Springbok', '#0a5c36', '', 'A332', 1], CCA: ['Air China', 'Air China', '#d3131b', '', 'B789', 1]
};
/* cidade: lat, lon (aprox.) para achar o setor de saída/chegada */
const CITY = {}; ('Addis Abeba,9,39|Amsterdã,52,5|Aracaju,-11,-37|Assunção,-25,-57.5|Atlanta,33.6,-84|Barcelona,41,2|Beijing,40,116|Belo Horizonte,-19.6,-44|Belém,-1.4,-48.5|Boa Vista,2.8,-60.7|Bogotá,4.7,-74|Brasília,-15.9,-47.9|Bruxelas,51,4.5|Buenos Aires,-34.8,-58.5|Cabo Frio,-22.9,-42.1|Caldas Novas,-17.7,-48.6|Campo Grande,-20.5,-54.7|Casablanca,33.4,-7.6|Cascavel,-25,-53.5|Caxias do Sul,-29.2,-51.2|Chapecó,-27.1,-52.7|Chicago,42,-88|Cidade do Cabo,-34,18.6|Cidade do México,19.4,-99|Cidade do Panamá,9,-79.4|Cuiabá,-15.6,-56.1|Curitiba,-25.5,-49.2|Dallas,32.9,-97|Doha,25.3,51.6|Dubai,25.2,55.4|El Calafate,-50.3,-72|Fernando de Noronha,-3.9,-32.4|Florianópolis,-27.7,-48.5|Fortaleza,-3.8,-38.5|Foz do Iguaçu,-25.6,-54.5|Frankfurt,50,8.6|Galeão RJ,-22.8,-43.2|Goiânia,-16.6,-49.2|Grande Dourados,-22.2,-54.9|Houston,30,-95|Ilhéus,-14.8,-39|Imperatriz,-5.5,-47.5|Istanbul,41.3,28.7|Jaguaruna,-28.7,-49|Jericoacoara,-2.9,-40.4|Ji-Paraná,-10.9,-61.8|Joanesburgo,-26.1,28.2|Joinville,-26.2,-48.8|João Pessoa,-7.1,-34.9|Juazeiro do Norte,-7.2,-39.3|Juiz de Fora,-21.5,-43.2|Lima,-12,-77|Lisboa,38.8,-9|Londres,51.5,-0.4|Londrina,-23.3,-51.1|Los Angeles,34,-118|Macapá,0,-51|Maceió,-9.5,-35.8|Madrid,40.5,-3.6|Manaus,-3,-60|Maringá,-23.5,-52|Mendoza,-32.8,-68.8|Miami,25.8,-80.3|Milão,45.6,8.7|Montes Claros,-16.7,-43.8|Montevideo,-34.8,-56|Munique,48.3,11.8|Natal,-5.8,-35.4|Navegantes,-26.9,-48.7|Newark,40.7,-74.2|Nova York,40.6,-73.8|Orlando,28.4,-81.3|Palmas,-10.3,-48.4|Paris,49,2.5|Passo Fundo,-28.2,-52.3|Petrolina,-9.4,-40.6|Porto,41.2,-8.7|Porto Alegre,-30,-51.2|Porto Seguro,-16.4,-39.1|Porto Velho,-8.7,-63.9|Punta Cana,18.6,-68.4|Recife,-8.1,-34.9|Ribeirão Preto,-21.1,-47.8|Roma,41.8,12.2|Rondonópolis,-16.6,-54.7|Salvador,-12.9,-38.3|Santa Cruz de la Sierra,-17.6,-63.1|Santiago,-33.4,-70.8|Santos Dumont RJ,-22.9,-43.2|Sinop,-11.9,-55.6|São José do Rio Preto,-20.8,-49.4|São Luís,-2.6,-44.2|Teresina,-5.1,-42.8|Toronto,43.7,-79.6|Uberlândia,-18.9,-48.2|Ushuaia,-54.8,-68.3|Vitória,-20.3,-40.3|Vitória da Conquista,-14.9,-40.9|Washington,38.9,-77.5|Zurich,47.5,8.5')
  .split('|').forEach(s => { const [n, a, o] = s.split(','); CITY[n] = [+a, +o]; });
function cityInfo(n) {
  const [a, o] = CITY[n] || [-15, -47], p1 = rad(-23.43), p2 = rad(a), dl = rad(o + 46.47);
  const b = deg(Math.atan2(Math.sin(dl) * Math.cos(p2), Math.cos(p1) * Math.sin(p2) - Math.sin(p1) * Math.cos(p2) * Math.cos(dl)));
  return { b, km: 6371 * Math.acos(clamp(Math.sin(p1) * Math.sin(p2) + Math.cos(p1) * Math.cos(p2) * Math.cos(dl), -1, 1)) };
}

/* ---------- pistas e procedimentos ---------- */
const RW = {};
for (const [n, a, b] of [['10L', 0, 1], ['10R', 0, 1], ['28R', 1, 0], ['28L', 1, 0]]) {
  const k = n === '28R' ? '10L' : n === '28L' ? '10R' : n, T = D.rwy[k][a], E = D.rwy[k][b], len = hyp(E[0] - T[0], E[1] - T[1]);
  RW[n] = { n, k, x: T[0], y: T[1], len, ux: (E[0] - T[0]) / len, uy: (E[1] - T[1]) / len, crs: brg(T[0], T[1], E[0], E[1]) };
}
/* coordenadas relativas à cabeceira: s = ao longo, t = lateral (esquerda +) */
const onRw = (r, x, y) => { const X = x - r.x, Y = y - r.y; return [X * r.ux + Y * r.uy, -X * r.uy + Y * r.ux]; };
const CFG = {
  10: { dep: '10L', arr: '10R', alt: '10L', star: 'LOMEN', ga: 'ISIMU' },
  28: { dep: '28R', arr: '28L', alt: '28R', star: 'UTKUG', ga: 'ISIMU' }
};
const HP = { '10L': { G: 212, H: 826 }, '28R': { Q: 820, P: 371 } };                    // nós de entrada na pista
const EXITS = { '10R': [[78, 'BB', 14], [7, 'CC', 16], [18, 'O', 8]], '28L': [[1351, 'G', 7], [159, 'D', 9], [58, 'E', 9]], '10L': [[1445, 'N', 7], [236, 'O', 8], [535, 'FF', 14], [820, 'Q', 7]], '28R': [[1531, 'L', 7], [28, 'DD', 14], [826, 'H', 8], [1491, 'G', 7]] };
const APPR = {
  '10R': { iaf: 'LOMEN', via: [['LOMEN', 6000], ['GR202', 5100], ['LUTPO', 4500]], name: 'ILS Y' }, '10L': { iaf: 'LOMEN', via: [['LOMEN', 6000], ['VUTBU', 5100]], name: 'ILS N' },
  '28L': { iaf: 'UTKUG', via: [['UTKUG', 6000], ['ETIKO', 4500]], name: 'ILS W' }, '28R': { iaf: 'UTKUG', via: [['UTKUG', 6000], ['EDPAM', 4500]], name: 'ILS W' }
};
const P = s => s.split(' ').map(w => { const [f, a] = w.split(':'); return [f, a ? +a * 100 : 0]; });
const STARS = {
  10: { EDMUS: ['EDMUS 2A', P('POLYP:150 GR284:110 GR286:110 GR283:100 GR287:90 GR288:80 GR289:70 LOMEN:60')], VUNOX: ['SANPA 1A', P('GR259:180 GR262:160 SANPA:90 GR283:80 LOMEN:60')], MOLLE: ['MOLLE 1A', P('GR273:140 GR274:140 GR276:140 GR277:140 SANPA:90 GR283:80 LOMEN:60')] },
  28: { EDMUS: ['EDMUS 1B', P('EDMUS:170 NIBVO:150 POLYP:120 GR278:90 GR279:85 GR281:80 GR282:80 UTKUG:60')], VUNOX: ['VUNOX 1B', P('GR259:180 GR262:160 SANPA:90 GR253:80 GR254:70 UTKUG:60')], MOLLE: ['MOLLE 1B', P('GR274:140 GR276:140 GR277:140 SANPA:90 GR253:80 GR254:70 UTKUG:60')] }
};
const w = s => s.split(' ');
const SIDS = {
  10: { NUXEL: ['AMVUL 6A', w('AMVUL GR222 GR217 GR321 VUMEV NUXEL')], ISMOB: ['AMVUL 6A', w('AMVUL GR222 GR217 GR321 GR223 GR224 ORONU ISMOB')], GERTU: ['AMVUL 6A', w('AMVUL GR222 GR217 GR321 GR223 GR224 ORONU GERKA GERTU')], UREMI: ['EKOPO 1A', w('AMVUL GR027 EKOPO UREMI')], NIBRU: ['EKOPO 1A', w('AMVUL GR027 EKOPO NIBRU')], ASETA: ['ZORZA 3A', w('AMVUL GR027 GR209 GR212 CGO ZORZA GR214 GR216 LESSA ASETA')], SOVSI: ['ZORZA 3A', w('AMVUL GR027 GR209 GR212 CGO ZORZA SOVSI')], MADNI: ['ZORZA 3A', w('AMVUL GR027 GR209 GR212 CGO ZORZA MADNI')] },
  28: { NUXEL: ['ISNAP 2A', w('ISNAP GR237 GR242 GR232 ISOXO ORIMU VUMEV NUXEL')], ISMOB: ['XOLUS 1A', w('GR323 GR081 GR082 GR083 GR084 GR086 XOLUS ISMOB')], GERTU: ['XOLUS 1A', w('GR323 GR081 GR082 GR083 GR084 GR086 XOLUS GERTU')], UREMI: ['ISNAP 2A', w('ISNAP GR237 GR242 GR232 UREMI')], NIBRU: ['ISNAP 2A', w('ISNAP GR237 GR242 GR232 NIBRU')], ASETA: ['ZORZA 5B', w('ISNAP GR237 VUNVU CGO ZORZA GR219 UGTIX LESSA ASETA')], SOVSI: ['ZORZA 5B', w('ISNAP GR237 VUNVU CGO ZORZA SOVSI')], MADNI: ['ZORZA 5B', w('ISNAP GR237 VUNVU CGO ZORZA MADNI')] }
};
const sidGate = b => b < 32 ? 'NUXEL' : b < 105 ? 'UREMI' : b < 160 ? 'NIBRU' : b < 222 ? 'MADNI' : b < 262 ? 'SOVSI' : b < 295 ? 'ASETA' : b < 335 ? 'GERTU' : 'ISMOB';
const starGate = b => b >= 32 && b < 150 ? 'EDMUS' : b >= 150 && b < 330 ? 'MOLLE' : 'VUNOX';

/* ---------- malha de táxi ---------- */
const ADJ = []; D.nodes.forEach((_, i) => ADJ[i] = []);
for (const [a, b, r] of D.edges) { const l = hyp(D.nodes[a][0] - D.nodes[b][0], D.nodes[a][1] - D.nodes[b][1]); ADJ[a].push([b, l, r]); ADJ[b].push([a, l, r]); }
const NHD = (a, b) => brg(D.nodes[a][0], D.nodes[a][1], D.nodes[b][0], D.nodes[b][1]);
D.stands = D.stands.filter(q => !['205R', '408L', '507L', '606R', '607L'].includes(q[0])); // sem ligação utilizável na malha
const STAND = {}; D.stands.forEach(([r, n, h]) => STAND[r] = { r, n, h, x: D.nodes[n][0], y: D.nodes[n][1] });
const standNode = new Set(D.stands.map(s => s[1]));
const RWN = new Map(); D.nodes.forEach((p, i) => { for (const k of ['10L', '10R']) { const [s, t] = onRw(RW[k], ...p); if (Math.abs(t) < 8 && s > -110 && s < RW[k].len + 110) RWN.set(i, k); } });

/* menor caminho com limite de curva; opp = arestas usadas em sentido contrário por outros */
function route(from, hdg, goal, opt = {}) {
  const gp = D.nodes[goal], heap = [], best = new Map(), key = (n, p) => n * 4096 + p + 1;
  const push = o => { let i = heap.push(o) - 1; while (i) { const p = (i - 1) >> 1; if (heap[p].c <= o.c) break; heap[i] = heap[p]; i = p; } heap[i] = o; };
  const pop = () => { const t = heap[0], o = heap.pop(); if (heap.length) { let i = 0; for (;;) { let c = 2 * i + 1; if (c >= heap.length) break; if (c + 1 < heap.length && heap[c + 1].c < heap[c].c) c++; if (heap[c].c >= o.c) break; heap[i] = heap[c]; i = c; } heap[i] = o; } return t; };
  push({ c: 0, n: from, p: -1, h: hdg, b: null });
  while (heap.length) {
    const u = pop(), k = key(u.n, u.p); if (best.has(k)) continue; best.set(k, 1);
    if (u.n === goal) { const o = []; for (let q = u; q; q = q.b) o.push(q.n); return o.reverse(); }
    for (const [v, l, r] of ADJ[u.n]) {
      if (v === u.p || (standNode.has(v) && v !== goal)) continue;
      const rk = RWN.get(v); if (rk && v !== goal && !(opt.cross && opt.cross.includes(rk)) && hyp(D.nodes[v][0] - gp[0], D.nodes[v][1] - gp[1]) > 45) continue;
      const h = NHD(u.n, v), tn = u.h == null ? 0 : Math.abs(adiff(h, u.h)); if (tn > (opt.maxTurn || 100)) continue;
      let c = l + (tn > 40 ? tn * .8 : tn * .15);
      if (!r) c += l * .1;
      if (opt.opp && opt.opp.has(v * 4096 + u.n)) c += 300 + l * 6;
      if (opt.avoid) { const p = D.nodes[v]; if (hyp(p[0] - opt.avoid[0], p[1] - opt.avoid[1]) < 60) c += 3000; }
      push({ c: u.c + c, n: v, p: u.n, h, b: u });
    }
  }
  return null;
}
function routeVia(from, hdg, goal, via, opt) {
  let out = [from], h = hdg, cur = from;
  for (const g of [...(via || []), goal]) {
    if (g === cur) continue; const r = route(cur, h, g, opt); if (!r) return null;
    out = out.concat(r.slice(1)); cur = g; if (r.length > 1) h = NHD(r[r.length - 2], g);
  }
  return out;
}
function viaNames(nl) {
  const o = []; let len = 0, last = '';
  for (let i = 1; i < nl.length; i++) {
    if (nl[i] == null || nl[i - 1] == null) continue; const e = ADJ[nl[i - 1]].find(q => q[0] === nl[i]); if (!e) continue;
    const r = D.refs[e[2]]; if (!r) continue; if (r !== last) { len = 0; last = r; } len += e[1];
    if (len > 22 && o[o.length - 1] !== r) o.push(r);
  }
  return o;
}

/* ---------- estado ---------- */
let S = null;
const rnd = () => { S.seed = (S.seed * 1664525 + 1013904223) >>> 0; return S.seed / 4294967296; };
const pick = a => a[Math.floor(rnd() * a.length)];
const clock = t => { t = ((t % 86400) + 86400) % 86400; return pad(Math.floor(t / 3600)) + ':' + pad(Math.floor(t / 60) % 60); };
const byId = id => S.ac.find(a => a.id === id);
const mine = p => S.pos[p] && !S.pre;
function say(from, txt, a, kind) { if (S.pre) return; S.log.push({ t: S.t, f: from, x: txt, id: a ? a.id : 0, k: kind || '' }); if (S.log.length > 120) S.log.shift(); }
function atc(a, unit, txt, back) { say(unit, `${a.cs}, ${txt}.`, a, 'c'); say(a.cs, `${back || cap(txt)}, ${a.cs}.`, a, 'p'); }
const cap = s => s[0].toUpperCase() + s.slice(1);
function pts(n, why, a) { if (S.pre) return; S.score += n; S.ev.push({ t: S.t, n, why, id: a ? a.id : 0, x: a ? a.x : 0, y: a ? a.y : 0 }); if (S.ev.length > 200) S.ev.shift(); }
const callsign = (al, num) => `${AIRL[al] ? AIRL[al][1] : al} ${num}`;

function newShift(o) { // o: {pos:{g,t,a}, cfg, time(seg), dens, len(min)}
  S = { v: 1, t: o.time - 540, t0: o.time, pos: o.pos, cfg: o.cfg, dens: o.dens, len: o.len, seed: (Date.now() & 0xffffff) + 7, ac: [], log: [], ev: [], score: 0, seq: 1, q: [], wake: {}, sep: {}, pre: true, over: '',
    st: { dep: 0, arr: 0, park: 0, ga: 0, loss: 0, inc: 0, delay: 0, n: 0 }, wind: null, qnh: 0, lastSpawn: 0, lastA: 0, atis: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'[Math.floor(o.time / 3600) % 26] };
  const base = o.cfg === '10' ? 95 : 275; S.wind = { d: Math.round((base + (rnd() - .5) * 60) / 10) * 10, k: 3 + Math.floor(rnd() * 9) }; S.qnh = 1012 + Math.floor(rnd() * 11); S.temp = 17 + Math.floor(rnd() * 11);
  const add = (l, k) => l.forEach((r, i) => {
    const [h, c, al, num, term] = r.split('|'), [H, M] = h.split(':'), base = H * 3600 + M * 60;
    const f = ((i * 7919 + (k === 'D' ? 13 : 0)) % 100) / 100;
    for (const d of [-86400, 0, 86400]) {
      const T = base + d; if (T < o.time - 1500 || T > o.time + 6 * 3600) continue;
      if (o.dens < 1 && f > o.dens) continue;
      S.q.push({ k, T, c, al, num, term }); if (o.dens > 1 && f < o.dens - 1) S.q.push({ k, T: T + 420, c, al, num: String((+num + 5000) % 9000 + 1), term });
    }
  });
  add(D.dep, 'D'); add(D.arr, 'A');
  S.q.forEach(f => f.at = f.k === 'D' ? f.T - 2700 : f.T - 480 - (o.pos.a ? 900 : 330) + Math.floor(rnd() * 120));
  S.q.sort((a, b) => a.at - b.at);
  S.q = S.q.filter(f => f.k === 'D' ? f.T > S.t - 60 : f.at > S.t - 30);
  while (S.t < o.time) step(1);
  S.pre = false; S.score = 0; S.ev = []; S.log = []; S.st = { dep: 0, arr: 0, park: 0, ga: 0, loss: 0, inc: 0, delay: 0, n: 0 };
  S.ac.forEach(a => { a.w = a.nw = S.t; a.nd = needs(a); });
  say('ATIS', `Guarulhos informação ${S.atis}, ${clock(S.t)} local. Pouso ${CFG[S.cfg].arr}, decolagem ${CFG[S.cfg].dep}. Vento ${pad(S.wind.d, 3)} graus ${S.wind.k} nós, temperatura ${S.temp}, QNH ${S.qnh}.`);
  return S;
}

function mkAc(f) {
  const ci = cityInfo(f.c), A = AIRL[f.al] || AIRL.TAM, wide = A[5] || (ci.km > 4600 && f.al !== 'CMP' && f.al !== 'AVA'), l = (wide ? A[4] : A[3] || A[4]).split(' ');
  const ty = pick(l), T = TYPES[ty];
  return { id: S.seq++, cs: callsign(f.al, f.num), al: f.al, num: f.num, ty, L: T[0], W: T[1], wk: T[2], vapp: T[3], city: f.c, term: f.term, T: f.T, k: f.k, b: ci.b, x: 0, y: 0, h: 0, v: 0, alt: ELEV, st: '', w: S.t, path: null, s: 0, blk: 0, bt: 0 };
}
function freeStand(a) {
  const occ = S.ac.filter(b => b !== a && b.stand), ok = D.stands.filter(([r, n]) => {
    const p = STAND[r]; if (a.W > 45 && (/[LR]/.test(r) || !STAND[r + 'L'])) return false;
    return !occ.some(b => { const q = STAND[b.stand]; return hyp(p.x - q.x, p.y - q.y) < (a.W + b.W) / 2 + (r === b.stand ? 99 : 0) - 1 || (r.slice(0, 3) === b.stand.slice(0, 3) && (a.W > 45 || b.W > 45)); });
  });
  const pref = a.term === '1' ? '1' : a.term === '3' ? '56' : '234', p1 = ok.filter(s => pref.includes(s[0][0])), p2 = ok.filter(s => '2356'.includes(s[0][0]));
  const z = p1.length ? p1 : p2.length ? p2 : ok; return z.length ? pick(z)[0] : null;
}
function parkAt(a, r) { const p = STAND[r]; a.stand = r; a.h = p.h; a.x = p.x - Math.sin(rad(p.h)) * a.L * .38; a.y = p.y - Math.cos(rad(p.h)) * a.L * .38; a.v = 0; }

function spawn(f) {
  if (S.ac.some(a => a.cs === callsign(f.al, f.num))) return true;
  const a = mkAc(f), C = CFG[S.cfg];
  if (f.k === 'D') {
    const r = freeStand(a); if (!r) return f.T < S.t - 900;
    parkAt(a, r); a.st = 'park'; a.rw = C.dep; a.gate = sidGate(a.b); a.sid = SIDS[S.cfg][a.gate][0];
    a.eobt = f.T + Math.floor(rnd() * 240) - 60; if (a.eobt < S.t) a.eobt = S.t + rnd() * 200;
  } else {
    a.rw = C.arr; a.st = 'air'; a.gate = starGate(a.b);
    if (S.pos.a) {
      const [n, l] = STARS[S.cfg][a.gate], p = D.fix[l[0][0]], q = D.fix[l[1][0]];
      if (S.t - S.lastA < 100 || S.ac.some(b => b.st === 'air' && b.k === 'A' && b.gate === a.gate && hyp(b.x - p[0], b.y - p[1]) < 11 * NM)) return false; S.lastA = S.t;
      a.star = n; a.x = p[0]; a.y = p[1]; a.h = brg(...p, ...q); a.alt = l[0][1] + 2000; a.ias = 290; a.tAlt = l[0][1]; a.nav = { m: 'star', l: l.map(z => z.slice()), i: 1 }; a.ctl = 'a'; if (S.pre) a.via = 1;
      say(a.cs, `Controle São Paulo, ${a.cs}, ${a.wk !== 'M' ? 'pesado, ' : ''}chegada ${n}, cruzando ${fl(a.alt)}, informação ${S.atis}.`, a, 'p'); a.w = S.t;
    } else {
      const last = byId(S.lastSpawn), ap = APPR[a.rw], p = D.fix[ap.iaf], q = D.fix[ap.via[1][0]];
      if (last && last.st === 'air' && last.nav.m !== 'ga' && (hyp(last.x - p[0], last.y - p[1]) < ((last.wk !== 'M' ? 6.6 : 5.4) + (S.cfg === '28' ? .8 : 0)) * NM)) return false;
      if (S.ac.some(b => b.k === 'A' && b.st === 'air' && b.nav.m === 'star' && hyp(b.x - p[0], b.y - p[1]) < 7 * NM)) return false;
      a.x = p[0]; a.y = p[1]; a.h = brg(...p, ...q); a.alt = a.tAlt = 6000; a.ias = 210; a.ctl = 'a'; clearIls(a, a.rw, true); S.lastSpawn = a.id;
    }
  }
  S.ac.push(a); if (!S.pre) S.st.n++; return true;
}
const fl = alt => alt >= 8500 ? 'FL' + pad(Math.round(alt / 100), 3) : Math.round(alt / 100) * 100 + ' pés';

/* ---------- movimento no solo ---------- */
function setPath(a, pts2, nl) { a.path = pts2; a.nl = nl; a.cum = [0]; for (let i = 1; i < pts2.length; i++) a.cum[i] = a.cum[i - 1] + hyp(pts2[i][0] - pts2[i - 1][0], pts2[i][1] - pts2[i - 1][1]); a.s = 0; a.len = a.cum[a.cum.length - 1]; a.hs = []; a.lim = null; }
function at(a, s) {
  const c = a.cum, p = a.path; if (s <= 0) return p[0]; if (s >= a.len) return p[p.length - 1];
  let i = 1; while (c[i] < s) i++; const f = (s - c[i - 1]) / (c[i] - c[i - 1] || 1); return [p[i - 1][0] + (p[i][0] - p[i - 1][0]) * f, p[i - 1][1] + (p[i][1] - p[i - 1][1]) * f];
}
/* pontos de espera ao longo do trajeto */
function calcHolds(a, prev) {
  a.hs = []; const need = 75 + a.L / 2;
  for (const k of ['10L', '10R']) {
    const r = RW[k], dd = s => { const p = at(a, s), [u, t] = onRw(r, ...p); return u < -130 || u > r.len + 130 ? 999 : Math.abs(t); };
    let ins = dd(0) < 60, s = 0;
    for (; s < a.len; s += 6) {
      const d = dd(s);
      if (!ins && d < 30) { let q = s; while (q > 0 && dd(q) < need && s - q < 170) q -= 3; let e = s; while (e < a.len && dd(e) < need && e - s < 260) e += 5; const old = prev && prev.find(h => h.rw === k && h.ok); a.hs.push({ s: Math.max(0, q), e, rw: k, ok: !!old }); ins = true; }
      else if (ins && d > 70) ins = false;
    }
  }
  a.hs.sort((p, q) => p.s - q.s);
}
const oppEdges = me => { const o = new Set(); for (const b of S.ac) if (b !== me && b.nl && b.path && b.st !== 'push' && b.st !== 'air') for (let i = 1; i < b.nl.length; i++) if (b.cum[i] > b.s && b.nl[i] != null && b.nl[i - 1] != null) o.add(b.nl[i - 1] * 4096 + b.nl[i]); return o; };
function planPush(a) {
  const st = STAND[a.stand]; let prev = st.n, cur = ADJ[prev][0][0]; const lead = [prev, cur];
  while (ADJ[cur].length === 2) { const n = ADJ[cur].find(e => e[0] !== prev)[0]; prev = cur; cur = n; lead.push(cur); }
  a.hp = a.hp || (a.W > 45 ? Object.keys(HP[a.rw])[0] : Object.keys(HP[a.rw])[1]);
  let best = null;
  for (const [n] of ADJ[cur]) { // cauda para n, nariz para o lado oposto
    if (n === prev || RWN.has(n)) continue; const r = route(cur, NHD(n, cur), HP[a.rw][a.hp], { opp: oppEdges(a) }); if (!r || r[1] === prev) continue;
    let c = 0; for (let i = 1; i < r.length; i++) c += hyp(D.nodes[r[i]][0] - D.nodes[r[i - 1]][0], D.nodes[r[i]][1] - D.nodes[r[i - 1]][1]);
    if (!best || c < best.c) best = { c, n };
  }
  const p = [[a.x, a.y], ...lead.slice(1).map(i => D.nodes[i])]; let need = a.L / 2 + 30, u = cur, v = best ? best.n : null;
  while (v != null && need > 0) {
    const A = D.nodes[u], B = D.nodes[v], l = hyp(A[0] - B[0], A[1] - B[1]); if (l >= need) { p.push([A[0] + (B[0] - A[0]) * need / l, A[1] + (B[1] - A[1]) * need / l]); break; }
    p.push(B); need -= l; const h = NHD(u, v), nx = ADJ[v].filter(e => e[0] !== u && !standNode.has(e[0])).sort((x, y) => Math.abs(adiff(NHD(v, x[0]), h)) - Math.abs(adiff(NHD(v, y[0]), h)))[0]; u = v; v = nx ? nx[0] : null;
  }
  a.J = cur; setPath(a, p, p.map(() => null));
}
/* nó seguinte utilizável e rumo de chegada nele */
function nextNode(a) { for (let i = 1; i < a.nl.length; i++) if (a.nl[i] != null && a.cum[i] > a.s + 12 + a.v * a.v / 2) return i; return -1; }
function goalOf(a) { return a.k === 'D' ? HP[a.rw][a.hp] : STAND[a.stand].n; }
function planTaxi(a, via, avoid) { // devolve lista de nós
  const cross = a.k === 'D' ? [] : ['10L', '10R'], opt = { opp: oppEdges(a), cross, avoid };
  if (a.st === 'reqtaxi' && a.k === 'D' && !a.nl.some(n => n != null)) return routeVia(a.J, brg(a.x, a.y, ...D.nodes[a.J]), goalOf(a), via, opt);
  const i = nextNode(a); if (i < 0) return null; const p = a.path[i - 1], n = a.nl[i];
  return routeVia(n, brg(...p, ...D.nodes[n]), goalOf(a), via, opt);
}
function applyTaxi(a, nl) {
  const prev = a.hs, i = a.nl ? a.nl.findIndex((n, j) => n === nl[0] && a.cum[j] > a.s) : -1, mid = i > 0 ? [] : [];
  if (i > 0) for (let j = 1; j < i; j++) if (a.cum[j] > a.s) mid.push([a.path[j], a.nl[j]]);
  const p = [[a.x, a.y], ...mid.map(m => m[0]), ...nl.map(n => D.nodes[n])], ids = [null, ...mid.map(m => m[1]), ...nl];
  if (a.k === 'D') { const r = RW[a.rw], q = D.nodes[nl[nl.length - 1]], [s] = onRw(r, ...q); for (const d of [35, 80, 130]) { p.push([r.x + r.ux * (s + d), r.y + r.uy * (s + d)]); ids.push(null); } }
  setPath(a, p, ids); calcHolds(a, prev);
}
const MOVING = { push: 1, reqtaxi: 1, taxi: 1, hold: 1, lineup: 1, lined: 1, roll: 1, land: 1, exit: 1 };
function blockDist(a) { // distância livre à frente; 1e9 se livre
  const look = a.v * a.v / 1.6 + a.L + 95; let best = 1e9, who = 0;
  for (const b of S.ac) {
    if (b === a || !MOVING[b.st]) continue; const dx = b.x - a.x, dy = b.y - a.y, d0 = hyp(dx, dy); if (d0 > look + 60) continue;
    if (a.ghost && a.ghost > S.t || a.st === 'lineup' && (b.st === 'hold' || b.st === 'taxi' && b.k === 'D')) continue;
    const thr = 12 + (a.W + b.W) / 4, fwd = a.st === 'push' ? a.h + 180 : a.h;
    if (d0 < thr + 14 && Math.abs(adiff(brg(a.x, a.y, b.x, b.y), fwd)) > 80) continue;
    if (b.blk === a.id && Math.abs(adiff(b.h, a.h)) < 135 && b.st !== 'push' && a.id < b.id) continue;   // preferência em cruzamento
    for (let d = 8; d < look; d += 10) { if (a.s + d > a.len + 8) break; const p = at(a, a.s + d); if (hyp(p[0] - b.x, p[1] - b.y) < thr) { const fr = Math.max(0, d - (a.L / 2 + 14)); if (fr < best) { best = fr; who = b.id; } break; } }
  }
  a.blk = who; return best;
}
function moveGround(a, dt) {
  let end = a.st === 'taxi' && a.k === 'A' ? a.len - a.L * .38 : a.len, stop = end;
  if (a.lim != null) stop = Math.min(stop, a.lim);
  a.atHold = null;
  for (const h of a.hs) if (!h.ok && a.s <= h.s + 4) { if (h.s < stop) { stop = h.s; } if (h.s - a.s < 6) a.atHold = h.rw; break; }
  if (a.stop) stop = Math.min(stop, a.s + a.v * a.v / 2.4);
  if (a.gw) { const b = byId(a.gw); if (!b || !MOVING[b.st]) a.gw = 0; else { const d = hyp(b.x - a.x, b.y - a.y), beh = Math.abs(adiff(brg(b.x, b.y, a.x, a.y), b.h)) > 95; if (beh && d > 45 || d > 700) a.gw = 0; else stop = Math.min(stop, a.s + a.v * a.v / 2.4); } }
  if (!a.bn || S.t >= a.bn) { a.bd = a.s + blockDist(a); a.bn = S.t + .5; }
  stop = Math.min(stop, a.bd);
  const p1 = at(a, a.s + 4), p2 = at(a, a.s + 34), p0 = at(a, Math.max(0, a.s - 6)), turn = Math.abs(adiff(brg(...p1, ...p2), brg(...p0, ...p1)));
  let vt = a.st === 'push' ? 1.7 : turn > 45 ? 5 : turn > 18 ? 7.5 : (a.st === 'exit' ? Math.max(10, a.vx || 0) : 10.3);
  if (a.st === 'taxi' && a.k === 'A' && end - a.s < 90) vt = 3.5;
  const rem = Math.max(0, stop - a.s); vt = Math.min(vt, Math.sqrt(2 * .9 * rem)); if (rem < .6) vt = 0;
  a.v += clamp(vt - a.v, -1.9 * dt, .7 * dt); if (a.v < .05 && !vt) a.v = 0;
  a.s = Math.min(a.s + a.v * dt, a.len); const p = at(a, a.s); a.x = p[0]; a.y = p[1];
  if (a.v > .1) { const f = at(a, a.s + a.L * .22), b = at(a, a.s - a.L * .18); if (hyp(f[0] - b[0], f[1] - b[1]) > 2) { let h = brg(...b, ...f); if (a.st === 'push') h = (h + 180) % 360; a.h = (a.h + clamp(adiff(h, a.h), -22 * dt, 22 * dt) + 360) % 360; } }
  /* bloqueio prolongado */
  if (a.blk && a.v < .2 && a.st !== 'push') {
    a.bt += dt; a.lp = 0; const b = byId(a.blk);
    let c = b, loop = false; for (let i = 0; c && i < 8; i++) { if (c.id === a.id) { loop = true; break; } c = c.v < .3 && c.blk ? byId(c.blk) : null; }
    if (loop) { a.lp = 1;
      const ai = !mine('g');
      if (ai && a.bt > 12 && !a.rr && a.st === 'taxi') { a.rr = 1; const n = planTaxi(a, null, [b.x, b.y]); if (n && a.id > b.id) applyTaxi(a, n); }
      if (a.bt > (ai ? 45 : 240) && (a.id < b.id || a.bt > (ai ? 60 : 280))) { a.ghost = S.t + 60; a.bt = 0; if (!ai) { pts(-30, 'Impasse no solo', a); say('Solo', `Pátio informa: rebocador liberou o impasse de ${a.cs}.`, a, 'w'); } }
    }
  } else { a.bt = 0; if (a.v > 2) a.rr = 0; }
}

/* ---------- movimento no ar ---------- */
function clearIls(a, rw, quiet) {
  const ap = APPR[rw]; a.rw = rw; a.ils = { rw, loc: false, gs: false };
  const i = a.nav ? (a.nav.l || []).findIndex((f, j) => j >= a.nav.i && f[0] === ap.iaf) : -1;
  if (!a.nav || a.nav.m === 'hold') a.nav = { m: 'star', l: ap.via.map(z => z.slice()), i: a.nav ? 0 : 1 };
  else if (a.nav.m === 'star') { if (i >= 0) a.nav.l = a.nav.l.slice(0, i).concat(ap.via.map(z => z.slice())); }
  if (a.nav.m !== 'hdg') a.via = 1;
  if (!quiet) atc(a, 'Controle', `autorizada aproximação ${ap.name} pista ${rw}`);
}
const rwDist = (a, rw) => { const [s, t] = onRw(RW[rw], a.x, a.y); return [-s / NM, t / NM]; };   // NM até a cabeceira, desvio lateral
const keepNav = a => { if (a.nav && a.nav.l) a.res = { l: a.nav.l, i: a.nav.i, via: a.via }; };
function aligned(a) { // pista com a qual a aeronave já está alinhada, mesmo em vetor
  for (const rw of [CFG[S.cfg].arr, CFG[S.cfg].alt]) { const [d, e] = rwDist(a, rw); if (d > 3 && d < 22 && Math.abs(e) < .35 && Math.abs(adiff(RW[rw].crs, a.h)) < 20 && a.alt < ELEV + 50 + d * 318.4 + 1500) return rw; } return '';
}
function crosses(a, rw) { // a proa atual cruza o eixo da pista em posição utilizável?
  const r = RW[rw], [d, e] = rwDist(a, rw), H = rad(a.nav.m === 'hdg' ? a.nav.h : a.h), hx = Math.sin(H), hy = Math.cos(H), lat = -hx * r.uy + hy * r.ux, fw = hx * r.ux + hy * r.uy;
  if (Math.abs(e) < .5 && fw > .85) return true; if (e * lat >= 0 || fw < -.17) return false; const at = d - (-e / lat) * fw; return at > 3 && at < 26;
}
function goAround(a, why, fault) {
  a.nav = { m: 'ga', i: 0 }; a.res = null; a.ils = null; a.tAlt = 6000; a.tSpd = 0; a.cl = false; a.via = 0; a.ctl = 't'; a.w = S.t; if (a.st === 'land') a.st = 'air'; a.ias = Math.max(a.ias, a.vapp + 5);
  if (!S.pre) S.st.ga++; say(a.cs, `Torre, ${a.cs} arremetendo, ${why}.`, a, 'w'); if (fault) pts(-40, 'Arremetida: ' + why, a);
}
function flyAir(a, dt) {
  const n = a.nav; let th = a.h, r;
  const next = () => n.l[n.i];
  if (n.m === 'star' || n.m === 'sid') {
    const f = next();
    if (!f) { if (a.k === 'A') { a.nav = { m: 'hold', f: n.l[n.l.length - 1][0], ph: 0 }; if (!a.ils) say(a.cs, `${a.cs} em espera sobre ${a.nav.f}, aguardando autorização de aproximação.`, a, 'p'); } else { a.done = 1; } }
    else { const p = D.fix[f[0]], d = hyp(p[0] - a.x, p[1] - a.y); th = brg(a.x, a.y, ...p); const nx = n.l[n.i + 1], tn = nx ? Math.abs(adiff(brg(...p, ...D.fix[nx[0]]), th)) : 0, lead = Math.min(2.2 * NM, 350 + Math.tan(rad(Math.min(tn, 120)) / 2) * a.v * 20); if (d < lead) n.i++; }
    if (a.via && a.k === 'A') { const q = n.l.slice(n.i).find(z => z[1]); if (q) a.tAlt = Math.min(a.tAlt, q[1]); }
  } else if (n.m === 'hdg') th = n.h;
  else if (n.m === 'dct') { const p = D.fix[n.f]; th = brg(a.x, a.y, ...p); if (hyp(p[0] - a.x, p[1] - a.y) < 900) a.nav = { m: 'hold', f: n.f, ph: 0 }; }
  else if (n.m === 'hold') {
    const p = D.fix[n.f]; if (n.ph === 0) { th = brg(a.x, a.y, ...p); if (n.in == null) n.in = a.h; if (hyp(p[0] - a.x, p[1] - a.y) < 1100) { n.ph = 1; n.tm = S.t + 62 + 60; } }
    else { th = (n.in + 180) % 360; if (Math.abs(adiff(th, a.h)) > 150) th = (a.h + 90) % 360; if (S.t > n.tm) n.ph = 0; }
  } else if (n.m === 'ga') {
    r = RW[a.rw]; th = r.crs; if (a.alt > 3400 + (mine('t') ? 900 : 0) && a.alt > 5000) {
      a.ctl = 'a'; a.w = S.t; if (mine('a')) { a.nav = { m: 'dct', f: CFG[S.cfg].ga }; say(a.cs, `Controle, ${a.cs} na arremetida, subindo 6000 pés, direto ${CFG[S.cfg].ga}.`, a, 'p'); }
      else { a.nav = null; clearIls(a, CFG[S.cfg].arr, true); a.nav.i = 0; }
    }
  }
  /* ILS */
  if (a.ils) {
    r = RW[a.ils.rw]; const [d, e] = rwDist(a, a.ils.rw), da = adiff(r.crs, a.h);
    if (!a.ils.loc && d > .5 && d < 26 && (Math.abs(da) < 30 && Math.abs(e) < .5 || Math.abs(da) < 100 && Math.abs(e) < .12 + Math.abs(Math.sin(rad(da))) * (a.v / 110) * (1 - Math.cos(rad(da)) + .35) * 1.5)) { a.ils.loc = true; a.nav = { m: 'loc' }; }
    if (a.ils.loc) {
      th = r.crs + clamp(e * 70, -35, 35); const gs = ELEV + 50 + d * 318.4;
      if (!a.ils.gs && a.alt >= gs - 60 && a.alt < gs + 250) a.ils.gs = true;
      if (a.ils.gs) { a.tAlt = gs; a.alt += clamp(gs - a.alt, -28 * dt, 12 * dt); }
      else if (a.alt > gs) a.tAlt = gs; else if (a.via) a.tAlt = Math.min(a.tAlt, 4500);
      const sp = d > 9 ? 200 : d > 6 ? 180 : d > 4 ? 160 : a.vapp; a.aSpd = sp;
      if (d < 1.3 && (a.alt > gs + 260 || Math.abs(e) > .12)) return goAround(a, 'aproximação não estabilizada', mine('a'));
      if (a.ctl === 'a' && (d < 3.2 || (!mine('a') && d < 9.5))) { if (mine('a')) pts(-10, 'Transferência tardia à Torre', a); toTower(a, true); }
      if (d < .55) {
        const oc = occupied(a.ils.rw, a.id);
        if (!a.cl) return goAround(a, 'sem autorização de pouso', mine('t')); if (oc) return goAround(a, 'pista ocupada', mine('t'));
      }
      if (d < .02) { a.st = 'land'; a.ctl = 't'; a.v = a.vapp * KT; a.alt = ELEV; a.exit = null; a.td = S.t; return; }
    }
  }
  /* velocidade */
  let ts = a.tSpd || (a.k === 'D' ? (a.alt < 4500 ? 180 : a.alt < 10000 ? 250 : 290) : a.alt > 10000 ? 290 : a.alt > 7000 ? 240 : 220);
  if (a.k === 'A' && n.m === 'hold') ts = Math.min(ts, 220); if (a.aSpd) { const [d] = rwDist(a, a.rw); ts = a.tSpd && d > 5 ? Math.min(a.tSpd, a.aSpd + 10) : a.aSpd; } if (n.m === 'ga') ts = 190;
  a.ias = (a.ias || 180) + clamp(ts - (a.ias || 180), -1.1 * dt, 1.4 * dt); a.v = a.ias * KT * (1 + a.alt * 1.4e-5);
  /* altitude */
  if (!(a.ils && a.ils.gs)) { const up = a.k === 'D' || n.m === 'ga' ? (a.alt < 10000 ? 38 : 28) : 25, dn = a.ias > 250 ? 34 : 27; a.vs = clamp((a.tAlt - a.alt) / 4, -dn, a.wk === 'M' ? up : up * .8); a.alt += a.vs * dt; } else a.vs = -a.v * .1;
  /* curva */
  const rate = Math.min(3, 1091 * .45 / (a.v / KT)), df = n.turn && Math.abs(adiff(th, a.h)) > 8 ? ((n.turn > 0 ? (th - a.h + 720) % 360 : -((a.h - th + 720) % 360))) : adiff(th, a.h);
  a.h = (a.h + clamp(df, -rate * dt, rate * dt) + 360) % 360; a.x += Math.sin(rad(a.h)) * a.v * dt; a.y += Math.cos(rad(a.h)) * a.v * dt;
  if (!a.trn || S.t > a.trn) { a.trn = S.t + 5; (a.tr = a.tr || []).push([Math.round(a.x), Math.round(a.y)]); if (a.tr.length > 14) a.tr.shift(); }
}
function toTower(a, auto) { a.ctl = 't'; a.w = S.t; if (!auto) atc(a, 'Controle', `contate Torre Guarulhos 132,750. Bom pouso`, 'Torre 132,750'); say(a.cs, `Torre Guarulhos, ${a.cs} estabilizado no ILS pista ${a.rw}.`, a, 'p'); }

/* ---------- pista ---------- */
function onRunway(a, k) { if (!MOVING[a.st] || a.alt > ELEV + 60) return false; const r = RW[k], [s, t] = onRw(r, a.x, a.y); return Math.abs(t) < 58 && s > -130 && s < r.len + 130; }
function occupied(rw, not) { // quem decola não é bloqueado por quem está alinhado ou alinhando atrás dele
  const k = RW[rw].k, a = byId(not), dep = a && a.k === 'D' && a.st !== 'air', me = dep ? onRw(RW[a.rw], a.x, a.y)[0] : 0;
  return S.ac.find(b => b.id !== not && (onRunway(b, k) || b.st === 'lineup' && RW[b.rw].k === k) && !(dep && (b.st === 'lined' || b.st === 'lineup') && !b.cto && onRw(RW[a.rw], b.x, b.y)[0] < me - 70));
}
const crossing = k => S.ac.find(b => b.hs && b.st !== 'air' && b.st !== 'lineup' && b.hs.some(h => h.rw === k && h.ok && b.s < h.e && b.s > h.s - 60 && !(b.k === 'D' && h === b.hs[b.hs.length - 1])));
const finals = rw => S.ac.filter(b => b.st === 'air' && b.ils && RW[b.ils.rw].k === RW[rw].k && b.ils.loc).map(b => [rwDist(b, b.ils.rw)[0], b]).sort((p, q) => p[0] - q[0]);
const WAKE = { MM: 62, HM: 120, HH: 90, JM: 150, JH: 120, JJ: 90, MH: 62, MJ: 62, HJ: 90 };
const wakeLeft = a => { const l = S.wake[RW[a.rw].k]; return l ? Math.max(0, l.t + WAKE[l.w + a.wk] - S.t) : 0; };

/* ---------- comandos (servem ao jogador e à automação) ---------- */
const CMD = {
  push(a) { if (a.st !== 'reqpush') return; planPush(a); a.st = 'push'; atc(a, 'Solo', 'pushback e acionamento aprovados', 'Pushback e acionamento aprovados'); pts(5, 'Pushback', a); },
  taxi(a, o = {}) {
    if (a.k === 'D' && !['reqtaxi', 'taxi'].includes(a.st)) return; if (o.hp) a.hp = o.hp;
    const nl = o.nl || planTaxi(a, o.via); if (!nl) { say(a.cs, `${a.cs}, não consigo cumprir essa rota.`, a, 'w'); return; }
    const first = a.st !== 'taxi', v = viaNames(nl).join(', '); applyTaxi(a, nl); a.st = 'taxi'; a.stop = false; a.lim = null; a.w = S.t;
    atc(a, 'Solo', a.k === 'D' ? `táxi ao ponto de espera ${a.hp}, pista ${a.rw}${v ? ', via ' + v : ''}` : `táxi à posição ${a.stand}${v ? ' via ' + v : ''}`); if (first) pts(5, 'Táxi autorizado', a);
  },
  stop(a) { a.stop = true; atc(a, a.ctl === 't' ? 'Torre' : 'Solo', 'mantenha posição'); },
  go(a) { a.stop = false; a.gw = 0; atc(a, 'Solo', 'prossiga o táxi'); },
  give(a, o) { a.gw = o.id; const b = byId(o.id); atc(a, 'Solo', `dê passagem ao ${b.cs}`); },
  lineup(a) { if (a.st !== 'hold') return; a.hs.forEach(h => h.ok = true); a.st = 'lineup'; a.w = S.t; atc(a, 'Torre', `alinhe e mantenha pista ${a.rw}`); },
  takeoff(a) {
    if (a.st !== 'hold' && a.st !== 'lineup' && a.st !== 'lined') return;
    const b = occupied(a.rw, a.id) || crossing(RW[a.rw].k); if (b && b !== a) { say('Torre', `${a.cs}, pista ${a.rw}, autorizado decolagem.`, a, 'c'); say(a.cs, `Negativo, tráfego na pista, ${a.cs} mantendo.`, a, 'w'); pts(-20, 'Decolagem com pista ocupada', a); return; }
    if (wakeLeft(a) > 0) { pts(-15, 'Esteira de turbulência não respeitada', a); say(a.cs, `${a.cs} solicita separação de esteira.`, a, 'w'); if (!S.pre && wakeLeft(a) > 45) return; }
    a.hs.forEach(h => h.ok = true); if (a.st === 'hold') a.st = 'lineup'; a.cto = true; a.w = S.t; atc(a, 'Torre', `vento ${pad(S.wind.d, 3)} graus ${S.wind.k} nós, pista ${a.rw}, autorizado decolagem`, `Autorizado decolagem pista ${a.rw}`);
  },
  cancel(a) { a.cto = false; atc(a, 'Torre', 'cancele decolagem, mantenha posição'); },
  land(a) { a.cl = true; a.w = S.t; atc(a, 'Torre', `vento ${pad(S.wind.d, 3)} graus ${S.wind.k} nós, pista ${a.rw}, autorizado pouso`, `Autorizado pouso pista ${a.rw}`); },
  ga(a) { say('Torre', `${a.cs}, arremeta, suba para 6000 pés.`, a, 'c'); goAround(a, 'por instrução', false); },
  cross(a) { const h = a.hs.find(h => !h.ok); if (!h) return; h.ok = true; a.w = S.t; const n = CFG[S.cfg].dep; atc(a, 'Torre', `cruze pista ${RW[n].k === h.rw ? n : CFG[S.cfg].arr}`); pts(5, 'Cruzamento', a); },
  alt(a, o) { const up = o.v > a.alt; a.tAlt = o.v; a.via = 0; a.w = S.t; atc(a, 'Controle', `${up ? 'suba' : 'desça'} para ${fl(o.v)}${o.v < 8500 ? ', QNH ' + S.qnh : ''}`); },
  viastar(a) { a.via = 1; a.w = S.t; atc(a, 'Controle', `desça via chegada ${a.star}`); },
  spd(a, o) { a.tSpd = o.v; a.w = S.t; atc(a, 'Controle', o.v ? `${o.v > a.ias ? 'aumente' : 'reduza'} para ${o.v} nós` : 'velocidade a seu critério'); },
  hdg(a, o) { const t = (o.v - MAGVAR + 360) % 360, d = o.turn || Math.sign(adiff(t, a.h)); if (a.ils && a.ils.loc) a.ils = null; a.aSpd = 0; keepNav(a); a.nav = { m: 'hdg', h: t, turn: o.turn }; a.via = 0; a.w = S.t; if (a.alt > 0 && a.k === 'A' && a.tAlt > a.alt) a.tAlt = Math.round(a.alt / 100) * 100; atc(a, 'Controle', `curva à ${d < 0 ? 'esquerda' : 'direita'} proa ${pad(o.v, 3)}`); },
  dct(a, o) {
    a.aSpd = 0; a.w = S.t; if (a.ils && a.ils.loc) a.ils = null; const L = a.k === 'A' ? STARS[S.cfg][a.gate][1].map(z => z.slice()) : SIDS[S.cfg][a.gate][1].map(f => [f, 0]), i = L.findIndex(z => z[0] === o.f);
    a.nav = i >= 0 ? { m: a.k === 'A' ? 'star' : 'sid', l: L, i } : { m: 'dct', f: o.f }; if (a.ils) clearIls(a, a.ils.rw, true); atc(a, 'Controle', `voe direto ${o.f}`);
  },
  resume(a) { // volta à STAR/SID no próximo ponto que ainda está à frente
    const q = a.res || { l: a.k === 'A' ? STARS[S.cfg][a.gate][1].map(z => z.slice()) : SIDS[S.cfg][a.gate][1].map(f => [f, 0]), i: 0, via: 0 }, l = q.l; let i = Math.min(q.i, l.length - 1);
    while (i < l.length - 1) { const p = D.fix[l[i][0]], n = D.fix[l[i + 1][0]]; if ((p[0] - a.x) * (n[0] - p[0]) + (p[1] - a.y) * (n[1] - p[1]) > 0) break; i++; }
    if (a.ils && a.ils.loc) a.ils = null; a.aSpd = 0; a.w = S.t; a.nav = { m: a.k === 'A' ? 'star' : 'sid', l, i }; if (q.via) a.via = 1; a.res = null; if (a.ils) clearIls(a, a.ils.rw, true);
    atc(a, 'Controle', `reassuma a navegação, direto ${l[i][0]}, ${a.k === 'A' ? 'chegada ' + (a.star || '') : 'saída ' + a.sid}`);
  },
  noils(a) { a.ils = null; a.aSpd = 0; if (a.nav.m === 'loc') a.nav = { m: 'hdg', h: RW[a.rw].crs }; a.w = S.t; atc(a, 'Controle', 'cancele aproximação, mantenha proa e altitude'); a.tAlt = Math.max(3500, Math.round(a.alt / 100) * 100); },
  hold(a, o) { keepNav(a); a.nav = { m: 'hold', f: o.f, ph: 0 }; a.ils = null; a.aSpd = 0; a.w = S.t; atc(a, 'Controle', `espere sobre ${o.f}, conforme publicado`); },
  ils(a, o) { if (a.alt > 10500) { say(a.cs, `${a.cs} ainda muito alto para a aproximação.`, a, 'w'); } a.w = S.t; clearIls(a, o.rw); },
  tower(a) { const al = aligned(a); if (al && !(a.ils && a.ils.loc)) { a.rw = al; a.ils = { rw: al, loc: true, gs: false }; a.nav = { m: 'loc' }; } if (!a.ils || !a.ils.loc) { say(a.cs, `${a.cs} ainda não estabilizado no localizador.`, a, 'w'); return; } toTower(a); pts(10, 'Transferência à Torre', a); }
};
function cmd(id, name, o) { const a = byId(id); if (a && CMD[name]) { CMD[name](a, o); } }

/* ---------- transições por aeronave ---------- */
function tickAc(a, dt) {
  switch (a.st) {
    case 'park': if (S.t >= a.eobt) { a.st = 'reqpush'; a.ctl = 'g'; a.w = S.t; say(a.cs, `Solo Guarulhos, ${a.cs}, posição ${a.stand}, solicita pushback e acionamento, destino ${a.city}.`, a, 'p'); } break;
    case 'push': moveGround(a, dt); if (a.s >= a.len - 1) { a.st = 'reqtaxi'; a.v = 0; a.w = S.t; a.stand = null; a.nl = [null]; a.path = [[a.x, a.y]]; setPath(a, a.path, a.nl); say(a.cs, `${a.cs} pronto para o táxi.`, a, 'p'); } break;
    case 'taxi': moveGround(a, dt);
      if (a.k === 'D') { const h = a.hs[a.hs.length - 1]; if (h && a.s >= h.s - 8 && a.v < .5) { a.st = 'hold'; a.ctl = 't'; a.w = S.t; a.v = 0; say(a.cs, `Torre Guarulhos, ${a.cs} no ponto de espera ${a.hp}, pista ${a.rw}, pronto.`, a, 'p'); } }
      else if (a.s >= a.len - a.L * .38 - 1.2) { parkAt(a, a.stand); a.st = 'in'; a.ctl = ''; a.out = S.t + 1500 + rnd() * 1500; a.path = null; a.nl = null; pts(30, 'Chegada estacionada', a); if (!S.pre) S.st.park++; } break;
    case 'lineup': moveGround(a, dt); if (a.s >= a.len - 1.5) { a.st = 'lined'; a.v = 0; a.h = RW[a.rw].crs; a.w = S.t; } break;
    case 'lined': if (a.cto) { a.st = 'roll'; a.path = null; a.nl = null; a.hs = []; const o = occupied(a.rw, a.id); if (o) { a.st = 'lined'; a.cto = false; a.path = [[a.x, a.y]]; setPath(a, a.path, [null]); say(a.cs, `Tráfego na pista, ${a.cs} mantendo posição.`, a, 'w'); } } break;
    case 'roll': {
      const r = RW[a.rw], [, t] = onRw(r, a.x, a.y); a.v += (a.wk === 'M' ? 2.1 : 1.75) * dt; a.h = r.crs; a.x += r.ux * a.v * dt + r.uy * t * .2 * dt; a.y += r.uy * a.v * dt - r.ux * t * .2 * dt;
      if (a.v > (a.wk === 'M' ? 76 : 84)) {
        a.st = 'air'; a.ias = a.v / KT; a.tAlt = mine('a') ? 7000 : 24000; a.nav = { m: 'sid', l: SIDS[S.cfg][a.gate][1].map(f => [f, 0]), i: 0 }; a.ctl = 't'; a.off = S.t; S.wake[r.k] = { t: S.t, w: a.wk }; if (!S.pre) S.st.dep++; pts(50, 'Decolagem', a);
      } break;
    }
    case 'land': {
      const r = RW[a.rw], [s, t] = onRw(r, a.x, a.y);
      if (!a.exit) { const td = s + (a.wk === 'M' ? 380 : 470), dec = a.wk === 'M' ? 1.85 : 1.7; a.exit = EXITS[a.rw].find(e => { const q = onRw(r, ...D.nodes[e[0]])[0]; return td + (a.v * a.v - e[2] * e[2]) / (2 * dec) < q; }) || EXITS[a.rw][EXITS[a.rw].length - 1]; a.xs = onRw(r, ...D.nodes[a.exit[0]])[0]; }
      const rem = a.xs - s, tdn = S.t - a.td > 5; if (tdn) { const vt = Math.min(36, Math.sqrt(a.exit[2] ** 2 + 3 * Math.max(rem, 0))); a.v = Math.max(vt, a.v - 2.1 * dt); if (rem < 60) a.v = Math.min(a.v, Math.max(vt, a.exit[2])); } a.x += r.ux * a.v * dt + r.uy * t * .3 * dt; a.y += r.uy * a.v * dt - r.ux * t * .3 * dt; a.h = r.crs;
      if (rem < 3) {
        a.stand = freeStand(a); if (!a.stand) { a.stand = '715'; }
        let nl = route(a.exit[0], r.crs, STAND[a.stand].n, { opp: oppEdges(a), cross: ['10L', '10R'] }); a.st = 'exit'; a.vx = a.exit[2];
        if (!nl) { console.warn('sem rota', a.exit, a.stand); a.st = 'gone'; break; }
        setPath(a, [[a.x, a.y], ...nl.map(n => D.nodes[n])], [null, ...nl]); calcHolds(a); const need = 75 + a.L / 2;
        if (a.hs.length) a.lim = a.hs[a.hs.length - 1].e; else { let q = 0; while (q < a.len) { const [, tt] = onRw(r, ...at(a, q)); if (Math.abs(tt) > need) break; q += 5; } a.lim = q; }
        a.w = S.t; pts(50, 'Pouso', a); if (!S.pre) S.st.arr++;
      } break;
    }
    case 'exit': {
      moveGround(a, dt); if (a.atHold && !a.asked && a.v < .5) { a.asked = 1; a.w = S.t; say(a.cs, `Torre, ${a.cs} pista ${a.rw} livre, mantendo antes da pista ${CFG[S.cfg].dep}.`, a, 'p'); }
      const c = a.hs.length ? a.hs[a.hs.length - 1].e : a.lim; if (a.s >= c - 45 && (!a.hs.length || a.hs[a.hs.length - 1].ok)) { if (a.ctl !== 'g') { a.ctl = 'g'; a.w = S.t; a.rt = 1; say(a.cs, `Solo Guarulhos, ${a.cs} livrou, solicita táxi à posição ${a.stand}.`, a, 'p'); } } break;
    }
    case 'air': flyAir(a, dt);
      if (a.k === 'D') {
        if (a.ctl === 't' && a.alt > ELEV + 1500) { a.ctl = 'a'; a.w = S.t; if (mine('a')) say(a.cs, `Controle São Paulo, ${a.cs} decolado de Guarulhos, saída ${a.sid}, subindo para 7000 pés.`, a, 'p'); }
        const d = hyp(a.x, a.y) / NM; if (a.done || d > (S.pos.a ? 48 : 26)) { a.st = 'gone'; if (mine('a')) pts(a.alt > 13000 ? 40 : 10, a.alt > 13000 ? 'Saída entregue ao Centro' : 'Saída entregue baixa', a); }
      } else if (hyp(a.x, a.y) > 75 * NM) { a.st = 'gone'; pts(-60, 'Chegada saiu do setor', a); } break;
    case 'in': if (S.t > a.out) a.st = 'gone'; break;
  }
}

/* ---------- automação das posições não ocupadas ---------- */
function aiGround() {
  for (const a of S.ac) {
    if (a.st === 'reqpush' && S.t - a.w > 6) {
      if (S.ac.filter(b => b.k === 'D' && ['taxi', 'hold', 'reqtaxi', 'push'].includes(b.st)).length >= 11) continue;
      planPush(a); const pp = a.path; let ok = true;
      for (const b of S.ac) { if (b === a || !MOVING[b.st] || b.st === 'land' || b.st === 'roll') continue; if (pp.some(p => hyp(p[0] - b.x, p[1] - b.y) < 100)) ok = false; else if (b.path && b.st !== 'push') for (let d = 0; ok && d < (b.k === 'A' ? 1300 : 380) && b.s + d < b.len; d += 20) { const q = at(b, b.s + d); if (pp.some(p => hyp(p[0] - q[0], p[1] - q[1]) < 42)) ok = false; } else if (b.path && b.path.some(q => pp.some(p => hyp(p[0] - q[0], p[1] - q[1]) < 60))) ok = false; if (!ok) break; }
      if (ok) CMD.push(a); else { a.path = null; a.nl = null; }
    } else if (a.st === 'reqtaxi' && S.t - a.w > 8) CMD.taxi(a);
    else if (a.st === 'exit' && a.ctl === 'g' && a.rt) { a.rt = 0; CMD.taxi(a); }
  }
}
function aiTower() {
  const C = CFG[S.cfg];
  for (const rw of new Set([C.arr, C.dep])) {
    const F = finals(rw); if (F.length) { const [d, a] = F[0]; if (a.ctl === 't' && !a.cl && d < 6 && !occupied(rw, a.id) && !S.ac.some(b => b.st === 'lined' && RW[b.rw].k === RW[rw].k)) CMD.land(a); }
  }
  for (const k of ['10L', '10R']) {
    const X = S.ac.filter(a => a.atHold === k && (a.st === 'exit' || a.st === 'taxi') && a.v < 1 && !(a.st === 'taxi' && a.k === 'D')), dep = C.dep, isD = RW[dep].k === k;
    const F = finals(isD ? dep : C.arr), fd = F.length ? F[0][0] : 99, busy = S.ac.find(b => ['lineup', 'lined', 'roll', 'land'].includes(b.st) && RW[b.rw].k === k) || S.ac.find(b => b.st === 'air' && b.k === 'D' && b.off && S.t - b.off < 12 && RW[b.rw].k === k);
    if (X.length && !busy && fd > 2.2) X.forEach(a => S.t - a.w > 3 && CMD.cross(a));
    if (!isD) continue;
    const wait = X.length && X.some(a => S.t - a.w > 45) || X.length > 1;
    const Q = S.ac.filter(a => a.st === 'hold').sort((p, q) => p.w - q.w)[0], L = S.ac.find(a => a.st === 'lined' || a.st === 'lineup');
    if (L) { if (L.st === 'lined' && !L.cto && !wakeLeft(L) && !crossing(k) && !occupied(dep, L.id) && fd > 1.5) CMD.takeoff(L); }
    else if (Q && !wait && wakeLeft(Q) < 28 && !crossing(k) && !occupied(dep, Q.id) && fd > 4.5) CMD.lineup(Q);
  }
}

/* ---------- vigilância de separação ---------- */
function watch() {
  const A = S.ac.filter(a => a.st === 'air' && a.alt > ELEV + 1000);
  for (let i = 0; i < A.length; i++) { A[i].cf = 0; }
  for (let i = 0; i < A.length; i++) for (let j = i + 1; j < A.length; j++) {
    const a = A[i], b = A[j], d = hyp(a.x - b.x, a.y - b.y) / NM, v = Math.abs(a.alt - b.alt); if (d > 6 || v > 1900) continue;
    const near = a.k !== b.k && (hyp(a.x, a.y) < 9 * NM || hyp(b.x, b.y) < 9 * NM) && (a.ils || b.ils || a.nav.m === 'ga' || b.nav.m === 'ga') || (a.ils && b.ils && a.ils.loc && b.ils.loc && a.ils.rw !== b.ils.rw); if (near) continue;
    const td = a.k === 'D' && b.k === 'D' && Math.abs(a.off - b.off) < 400 && Math.abs(adiff(a.h, b.h)) > 25; if (td && d > 1.5) continue;
    const both = a.ils && b.ils && a.ils.loc && b.ils.loc, min = both || a.k === 'D' && b.k === 'D' ? 2.5 : 3;
    if (d < min && v < 900) { const k = a.id + '-' + b.id; a.cf = b.cf = 2; if (!S.sep[k]) { S.sep[k] = S.t; if (mine('a') && !S.pre) { S.st.loss++; pts(-100, `Perda de separação: ${a.cs} × ${b.cs}`, a); say('Alerta', `Perda de separação entre ${a.cs} e ${b.cs}: ${d.toFixed(1)} NM, ${Math.round(v / 100) * 100} pés.`, a, 'w'); } } }
    else if (d < 5 && v < 1200) { a.cf = Math.max(a.cf, 1); b.cf = Math.max(b.cf, 1); }
  }
  for (const a of S.ac) if (a.st === 'roll' && a.v > 15 || a.st === 'land') {
    const k = RW[a.rw].k, r = RW[a.rw], [s] = onRw(r, a.x, a.y);
    for (const b of S.ac) if (b !== a && onRunway(b, k)) {
      const ds = onRw(r, b.x, b.y)[0] - s; if (ds < 20) continue;
      if (!(b.st === 'roll' && b.v > a.v) && ds < 1600 && !S.sep['r' + a.id + '-' + b.id]) { S.sep['r' + a.id + '-' + b.id] = 1; if (mine('t')) { S.st.inc++; pts(-150, `Incursão em pista: ${a.cs} × ${b.cs}`, a); say('Alerta', `Incursão em pista ${a.rw}: ${b.cs} à frente de ${a.cs}.`, a, 'w'); } }
      if (ds < 45 && mine('t')) { S.over = `Colisão em pista entre ${a.cs} e ${b.cs}.`; }
    }
  }
}
function needs(a) { // instrução que a aeronave está aguardando
  switch (a.st) {
    case 'reqpush': return 'pushback'; case 'reqtaxi': return 'táxi'; case 'hold': return 'decolagem'; case 'lined': return a.cto ? '' : 'decolagem';
    case 'exit': return a.ctl === 'g' ? 'táxi' : a.atHold ? 'cruzar pista' : '';
    case 'taxi': return a.k === 'A' && a.atHold ? 'cruzar pista' : a.stop ? '' : a.lp && a.bt > 20 ? 'impasse' : '';
    case 'air': if (a.ctl === 't') return a.k === 'A' && !a.cl && a.nav.m !== 'ga' ? 'pouso' : ''; if (a.k === 'D') return a.tAlt <= 7000 && a.alt > 5500 ? 'subida' : '';
      if (a.nav.m === 'hold') return 'aproximação'; if (a.ctl === 'a' && (a.ils && a.ils.loc || a.nav.m === 'hdg' && aligned(a))) return 'ir à Torre'; if (!a.ils && a.nav.m === 'star' && !a.via && a.alt - a.tAlt < 300 && a.nav.i > 1) return 'descida';
      { const i = a.nav.l ? a.nav.l.length - a.nav.i : 9; if (!a.ils && a.nav.m === 'star' && i <= 2) return 'aproximação'; } return '';
  }
  return '';
}
const unitOf = a => a.ctl || '';

let acc = 0;
function step(dt) {
  S.t += dt; acc += dt;
  for (let i = 0; i < S.q.length && S.q[i].at <= S.t; i++) if (spawn(S.q[i])) { S.q.splice(i, 1); i--; }
  for (const a of S.ac) tickAc(a, dt);
  if (S.ac.some(a => a.st === 'gone')) S.ac = S.ac.filter(a => a.st !== 'gone');
  if (acc >= 1) {
    acc = 0; if (!mine('g')) aiGround(); if (!mine('t')) aiTower(); if (S.pre || S.pos.a) { if (S.pre) S.ac.forEach(a => { if (a.k === 'A' && a.st === 'air' && !a.ils && S.pos.a) a.via = 1; }); } watch();
    if (!S.pre) for (const a of S.ac) { const u = a.ctl, n = needs(a); if (n !== a.nd) { a.nd = n; a.nw = S.t; } if (u && S.pos[u] && n && S.t - a.nw > 150) { S.st.delay++; if (S.st.delay % 60 === 0) pts(-3, 'Aeronave esperando', a); } }
    if (!S.pre && S.len && S.t - S.t0 >= S.len * 60) S.over = S.over || 'fim';
  }
}
if (typeof module !== 'undefined') module.exports = { newShift, step, get S() { return S; }, cmd, needs, RW, route, D, viaNames, HP, EXITS, STAND, RWN, NHD, rwDist, clock, CMD, planTaxi, at, wakeLeft, occupied, crossing, CFG, finals, aligned, crosses };
