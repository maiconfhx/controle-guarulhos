/* Interface: desenho em canvas, fitas, comandos e toque. */
{
const $ = id => document.getElementById(id), esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const map = $('map'), cx = map.getContext('2d'), inset = $('inset'), ix = inset.getContext('2d'), stage = $('stage'), aside = document.querySelector('aside');
const POS = { g: ['Solo', 'Pushback e táxi', { g: 1 }], t: ['Torre', 'Pousos, decolagens e cruzamentos', { t: 1 }], gt: ['Solo + Torre', 'As duas frequências juntas', { g: 1, t: 1 }], a: ['Aproximação', 'Radar, vetores e ILS', { a: 1 }], all: ['Todas as posições', 'Do setor de chegada ao portão', { g: 1, t: 1, a: 1 }] };
const opt = Object.assign({ pos: 'gt', h: new Date().getHours(), cfg: '10', dens: 1, len: 60 }, load('cgru-opt') || {});
let ouve = false, falei = -1e9, playing = false, paused = false, speed = 1, sel = 0, view = 'solo', mode = null, demo = true, sound = false, lastLog = 0, lastEv = 0, showProc = true;
const cam = { solo: { x: 0, y: 0, z: .1, r: 0 }, radar: { x: 0, y: 0, z: .004, r: 0 } };
function load(k) { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } }
function save(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* sem armazenamento */ } }

/* ---------- câmera ---------- */
let W = 100, H = 100, dpr = 1;
const mat = (c, w, h) => { const co = Math.cos(c.r), si = Math.sin(c.r); return [c.z * co, c.z * si, c.z * si, -c.z * co, w / 2 - c.z * (co * c.x + si * c.y), h / 2 - c.z * (si * c.x - co * c.y)]; };
const proj = (m, x, y) => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];
const unproj = (m, X, Y) => { const d = m[0] * m[3] - m[1] * m[2], a = X - m[4], b = Y - m[5]; return [(m[3] * a - m[2] * b) / d, (m[0] * b - m[1] * a) / d]; };
const TILT = rad(16.3);
function fit(v, w = W, h = H, left = 0) {
  if (v === 'solo') { const port = h > w * 1.05, r = TILT + (port ? Math.PI / 2 : 0), long = 4750, wide = 2150; return { x: 60, y: 40, r, z: port ? Math.min(h / long, w / wide) : Math.min(w / long, h / wide) }; }
  const nm = playing && !S.pos.a ? 15 : 41; return { x: 0, y: playing && !S.pos.a ? 0 : 6 * NM, r: 0, z: Math.min(w, h) / 2 / (nm * NM) };
}
function resize() {
  const b = stage.getBoundingClientRect(); dpr = Math.min(window.devicePixelRatio || 1, 2); W = b.width; H = b.height; map.width = W * dpr; map.height = H * dpr;
  const q = inset.getBoundingClientRect(); if (q.width) { inset.width = q.width * dpr; inset.height = q.height * dpr; }
  if (!cam.user) { cam.solo = fit('solo'); cam.radar = fit('radar'); if (demo && innerWidth > 1000) { cam.solo.z *= .9; cam.solo.x -= 300 / cam.solo.z * .75; } }
}
new ResizeObserver(resize).observe(stage);

/* ---------- desenho do solo ---------- */
const P2 = (polys, close) => { const p = new Path2D(); for (const q of polys) { q.forEach((v, i) => i ? p.lineTo(v[0], v[1]) : p.moveTo(v[0], v[1])); if (close) p.closePath(); } return p; };
const aeroP = P2(D.aero, 1), aprP = P2(D.aprons, 1), bldP = P2(D.bld, 1), jbP = P2(D.jb, 0);
const nodeXY = i => D.nodes[i], twP = P2(D.edges.map(e => [nodeXY(e[0]), nodeXY(e[1])]), 0), twNamed = P2(D.edges.filter(e => e[2]).map(e => [nodeXY(e[0]), nodeXY(e[1])]), 0);
const LAB = []; { // letras das taxiways, uma a cada ~420 m
  const by = {}; for (const [a, b, r] of D.edges) if (r) (by[D.refs[r]] = by[D.refs[r]] || []).push([(nodeXY(a)[0] + nodeXY(b)[0]) / 2, (nodeXY(a)[1] + nodeXY(b)[1]) / 2, hyp(nodeXY(a)[0] - nodeXY(b)[0], nodeXY(a)[1] - nodeXY(b)[1])]);
  for (const r in by) { const got = []; by[r].sort((p, q) => q[2] - p[2]).forEach(p => { if (got.every(g => hyp(g[0] - p[0], g[1] - p[1]) > 420)) { got.push(p); LAB.push([r, p[0], p[1]]); } }); }
}
const HOT = [['HS1', '10L', -60, 20], ['HS2', '10R', 520, -110], ['HS3', '10L', 1601, 0], ['HS4', '10L', 2213, 0]].map(([n, k, s, t]) => { const r = RW[k]; return [n, r.x + r.ux * s - r.uy * t, r.y + r.uy * s + r.ux * t]; });
const PAL = { grass: '#0a2224', aero: '#0d282a', apron: '#1b3a3c', tw: '#264749', rw: '#050f11', bld: '#3b5a5b', roof: '#557778', line: '#4f9484', mark: '#b9c9c6' };
function drawSolo(c, w, h, cm, mini) {
  const col = k => PAL[k], m = mat(cm, w, h), z = cm.z, T = (k = 1) => c.setTransform(m[0] * dpr, m[1] * dpr, m[2] * dpr, m[3] * dpr, m[4] * dpr, m[5] * dpr);
  c.setTransform(dpr, 0, 0, dpr, 0, 0); c.fillStyle = col('grass'); c.fillRect(0, 0, w, h); T();
  c.lineJoin = c.lineCap = 'round'; c.fillStyle = col('aero'); c.fill(aeroP); c.fillStyle = col('apron'); c.fill(aprP);
  c.strokeStyle = col('tw'); c.lineWidth = 25; c.stroke(twNamed); c.lineWidth = 14; c.strokeStyle = col('apron'); c.stroke(twP); c.strokeStyle = col('tw'); c.lineWidth = 23; c.stroke(twNamed);
  for (const k of ['10L', '10R']) {
    const r = RW[k], L = r.len; c.save(); c.transform(r.ux, r.uy, -r.uy, r.ux, r.x, r.y);
    c.fillStyle = col('tw'); c.fillRect(-150, -31, L + 300, 62); c.fillStyle = col('rw'); c.fillRect(k === '10L' ? -88 : -60, -23, L + (k === '10L' ? 153 : 120), 46);
    c.fillStyle = col('mark'); if (z > .05) { for (let s = 260; s < L - 260; s += 60) c.fillRect(s, -.8, 32, 1.6); for (const e of [0, 1]) for (let i = -5; i <= 5; i++) if (i) c.fillRect(e ? L - 36 : 6, i * 3.6 - 1, 30, 2); for (const e of [400, L - 445]) { c.fillRect(e, 8, 45, 7); c.fillRect(e, -15, 45, 7); } }
    c.fillRect(-2, -23, 3, 46); c.fillRect(L - 1, -23, 3, 46);
    { c.fillStyle = '#7d8f8b'; const q = Math.max(2.5, 1.3 / z); for (let s = 0; s <= L; s += 60) { c.fillRect(s, 24, q, q); c.fillRect(s, -24 - q, q, q); } c.fillStyle = '#58ff9a'; const op = S.cfg === '28' ? L : 0; for (let i = -22; i <= 22; i += 6) c.fillRect(op, i, q, q); }
    c.restore();
  }
  c.strokeStyle = col('line'); c.lineWidth = Math.max(.7, .7 / z); c.globalAlpha = z > .16 ? .9 : .45; c.stroke(twP); c.globalAlpha = 1;
  c.save(); c.translate(6, -9); c.fillStyle = '#0006'; c.fill(bldP); c.restore();
  c.fillStyle = col('bld'); c.fill(bldP); c.strokeStyle = col('roof'); c.lineWidth = Math.max(2, 1 / z); c.stroke(bldP); c.lineWidth = 4; c.stroke(jbP);
  if (!mini) {
    c.setTransform(dpr, 0, 0, dpr, 0, 0); c.textAlign = 'center'; c.textBaseline = 'middle';
    for (const k of ['10L', '28R', '10R', '28L']) { const r = RW[k], p = proj(m, r.x - r.ux * 210, r.y - r.uy * 210); c.font = '700 15px "Barlow Semi Condensed",sans-serif'; tag(c, k, p, '#a51d14', '#fff'); }
    c.font = '700 12px "Barlow Semi Condensed",sans-serif'; if (z > .13) for (const [r, x, y] of LAB) { if (r.length > 1 && z < (/^Y\d/.test(r) ? .6 : .2)) continue; const p = proj(m, x, y); if (p[0] > -20 && p[0] < w + 20 && p[1] > -20 && p[1] < h + 20) tag(c, r, p, '#16160e', '#ffd400', 1); }
    if (z > .16) for (const [n, x, y] of HOT) { const p = proj(m, x, y); c.strokeStyle = '#a14f77'; c.lineWidth = 1.5; c.beginPath(); c.arc(p[0], p[1], 62 * z, 0, 7); c.stroke(); c.fillStyle = '#c987a6'; c.fillText(n, p[0] + 62 * z + 14, p[1] + 14); }
    if (z > .55) { c.fillStyle = '#9db5b2'; c.font = '11px B612,sans-serif'; for (const r in STAND) { const q = STAND[r], p = proj(m, q.x + Math.sin(rad(q.h)) * 9, q.y + Math.cos(rad(q.h)) * 9); c.fillText(r, ...p); } }
  }
  /* rotas */
  const s = byId(sel); c.lineCap = 'round';
  if (!mini && s && s.path && s.st !== 'air') pathLine(c, m, s, '#ffd400');
  if (mode && mode.k === 'via' && mode.nl) { c.setTransform(dpr, 0, 0, dpr, 0, 0); c.strokeStyle = '#ff3fa4'; c.lineWidth = 5; c.beginPath(); mode.nl.forEach((n, i) => { const p = proj(m, ...nodeXY(n)); i ? c.lineTo(...p) : c.moveTo(...p); }); c.stroke(); mode.via.forEach(n => { const p = proj(m, ...nodeXY(n)); c.fillStyle = '#fff'; c.beginPath(); c.arc(...p, 7, 0, 7); c.fill(); c.stroke(); }); }
  for (const a of S.ac) if ((a.st !== 'air' || a.alt < ELEV + 1700) && !(mini && (a.st === 'park' || a.st === 'in'))) sprite(c, m, a, z, mini);
  if (!mini) labelsSolo(c, m, w, h, z);
}
function tag(c, t, p, bg, fg, small) { const w = c.measureText(t).width + (small ? 8 : 12), h = small ? 16 : 20; c.fillStyle = bg; c.fillRect(p[0] - w / 2, p[1] - h / 2, w, h); c.fillStyle = fg; c.fillText(t, p[0], p[1] + 1); }
function pathLine(c, m, a, col) {
  c.setTransform(dpr, 0, 0, dpr, 0, 0); c.strokeStyle = col; c.globalAlpha = .85; c.lineWidth = 4; c.beginPath(); c.moveTo(...proj(m, a.x, a.y));
  a.path.forEach((p, i) => { if (a.cum[i] > a.s) c.lineTo(...proj(m, ...p)); }); c.stroke(); c.globalAlpha = 1;
  for (const h of a.hs || []) if (!h.ok) { const p = proj(m, ...at(a, h.s + a.L / 2)); c.fillStyle = '#e02b20'; c.beginPath(); c.arc(...p, 6, 0, 7); c.fill(); }
}
function sprite(c, m, a, z, mini) { // ícone simples: azul sai, amarelo chega, cinza parado
  const k = Math.max(1, (mini ? 9 : a.id === sel ? 20 : W < 600 ? 12 : 17) / (a.L * z)), L = a.L * k, w = a.W * k / 2, r = L * .06, off = a.st === 'park' || a.st === 'in';
  c.setTransform(m[0] * dpr, m[1] * dpr, m[2] * dpr, m[3] * dpr, m[4] * dpr, m[5] * dpr); c.translate(a.x, a.y); c.rotate(-rad(a.h));
  c.beginPath(); [[0, .5], [r, .4], [r, .12], [w, -.14], [w, -.22], [r, -.1], [r * .7, -.36], [w * .36, -.46], [w * .36, -.52], [0, -.47]].forEach(([x, y], i) => i ? c.lineTo(x, y * L) : c.moveTo(x, y * L));
  [[w * .36, -.52], [w * .36, -.46], [r * .7, -.36], [r, -.1], [w, -.22], [w, -.14], [r, .12], [r, .4]].forEach(([x, y]) => c.lineTo(-x, y * L)); c.closePath();
  c.fillStyle = a.cf === 2 ? '#ff5a45' : a.id === sel ? '#ffffff' : off ? '#7f9a99' : a.k === 'A' ? '#f4d968' : '#8fd0ee'; c.fill();
}
function labelsSolo(c, m, w, h, z) {
  c.setTransform(dpr, 0, 0, dpr, 0, 0); c.font = '700 12px B612,sans-serif'; c.textAlign = 'left'; const used = [];
  const L = S.ac.filter(a => a.st !== 'in' && (a.st !== 'park' || z > .5 || a.id === sel) && (a.st !== 'air' || a.alt < ELEV + 1700)).sort((a, b) => (b.id === sel) - (a.id === sel) || (needs(b) ? 1 : 0) - (needs(a) ? 1 : 0));
  for (const a of L) {
    const p = proj(m, a.x, a.y); if (p[0] < -30 || p[0] > w + 30 || p[1] < -30 || p[1] > h + 30) continue; const nd = playing && S.pos[a.ctl] && needs(a), t = z < .12 && !nd && a.id !== sel ? '' : a.cs; if (!t) continue;
    const tw = c.measureText(t).width + 8, o = Math.max(12, a.L * z * .5 + 5); let spot = null;
    for (const [dx, dy] of [[o, -o], [o, o], [-o - tw, -o], [-o - tw, o], [-tw / 2, -o - 18], [-tw / 2, o + 14], [o + 20, -o - 20], [-o - tw - 20, o + 20]]) { const r = [p[0] + dx, p[1] + dy - 9, tw, 18]; if (!used.some(u => r[0] < u[0] + u[2] && u[0] < r[0] + r[2] && r[1] < u[1] + u[3] && u[1] < r[1] + r[3])) { spot = r; break; } }
    if (!spot) { if (!nd && a.id !== sel) continue; spot = [p[0] + o, p[1] - o - 9, tw, 18]; } used.push(spot);
    c.strokeStyle = '#1118'; c.lineWidth = 1; c.beginPath(); c.moveTo(...p); c.lineTo(spot[0] + tw / 2, spot[1] + 9); c.stroke();
    c.fillStyle = nd ? '#a5230f' : a.id === sel ? '#ffd400' : a.k === 'D' ? '#cfe6f5' : '#f8e7a6'; c.fillRect(...spot); c.fillStyle = nd ? '#fff' : '#17211f'; c.fillText(t, spot[0] + 4, spot[1] + 10);
  }
}

/* ---------- radar ---------- */
function drawRadar(c, w, h, cm, mini) {
  const m = mat(cm, w, h), z = cm.z; c.setTransform(dpr, 0, 0, dpr, 0, 0); c.fillStyle = '#0a2a2c'; c.fillRect(0, 0, w, h); c.lineCap = 'butt';
  c.strokeStyle = '#1d4a4b'; c.lineWidth = 1; c.textAlign = 'center'; c.textBaseline = 'middle'; const o = proj(m, 0, 0); c.font = '11px B612,sans-serif';
  for (let r = 5; r <= 60; r += z * NM > 22 ? 5 : 10) { c.beginPath(); c.arc(o[0], o[1], r * NM * z, 0, 7); c.stroke(); if (!mini && r % 10 === 0) { c.fillStyle = '#4e8180'; c.fillText(r, o[0], o[1] - r * NM * z - 7); } }
  const C = CFG[S.cfg];
  if (!mini && showProc) {
    const fx = new Set(), line = (l, col, dash) => { c.strokeStyle = col; c.setLineDash(dash); c.beginPath(); l.forEach((n, i) => { const f = D.fix[n]; if (!f) return; fx.add(n); const p = proj(m, ...f); i ? c.lineTo(...p) : c.moveTo(...p); }); c.stroke(); c.setLineDash([]); };
    c.lineWidth = 1.3; if (!playing || S.pos.a) for (const g in STARS[S.cfg]) line(STARS[S.cfg][g][1].map(q => q[0]), '#8a7a3a', []); for (const q of [C.arr, C.alt]) line(APPR[q].via.map(v => v[0]), '#8a7a3a', []); for (const g in SIDS[S.cfg]) line(SIDS[S.cfg][g][1], '#34677c', [6, 5]);
    c.font = '11px B612,sans-serif'; for (const n of fx) { const p = proj(m, ...D.fix[n]); if (p[0] < 0 || p[0] > w || p[1] < 0 || p[1] > h) continue; c.strokeStyle = '#7fa9a6'; c.beginPath(); c.moveTo(p[0], p[1] - 5); c.lineTo(p[0] + 4, p[1] + 3); c.lineTo(p[0] - 4, p[1] + 3); c.closePath(); c.stroke(); if (!/^GR/.test(n) || z * NM > 9) { c.fillStyle = '#7fa9a6'; c.fillText(n, p[0], p[1] + 13); } }
  }
  for (const k of [C.arr, C.alt]) { const r = RW[k]; c.strokeStyle = '#c9d6cf'; c.setLineDash([8, 6]); c.lineWidth = 1; c.beginPath(); c.moveTo(...proj(m, r.x, r.y)); c.lineTo(...proj(m, r.x - r.ux * 14 * NM, r.y - r.uy * 14 * NM)); c.stroke(); c.setLineDash([]); for (let d = 2; d < 14; d += 2) { const q = proj(m, r.x - r.ux * d * NM - r.uy * 300, r.y - r.uy * d * NM + r.ux * 300), q2 = proj(m, r.x - r.ux * d * NM + r.uy * 300, r.y - r.uy * d * NM - r.ux * 300); c.beginPath(); c.moveTo(...q); c.lineTo(...q2); c.stroke(); } }
  for (const k of ['10L', '10R']) { const r = RW[k]; c.strokeStyle = '#fff'; c.lineWidth = 3; c.beginPath(); c.moveTo(...proj(m, r.x, r.y)); c.lineTo(...proj(m, r.x + r.ux * r.len, r.y + r.uy * r.len)); c.stroke(); }
  c.font = '700 12px B612,sans-serif'; c.textAlign = 'left'; const used = [];
  const s = byId(sel); if (!mini && s && s.st === 'air' && s.nav && s.nav.l) { c.strokeStyle = '#ffd400'; c.lineWidth = 2; c.beginPath(); c.moveTo(...proj(m, s.x, s.y)); s.nav.l.slice(s.nav.i).forEach(f => c.lineTo(...proj(m, ...D.fix[f[0]]))); c.stroke(); }
  for (const a of S.ac) {
    if (a.st !== 'air') continue; const p = proj(m, a.x, a.y); if (p[0] < -20 || p[0] > w + 20 || p[1] < -20 || p[1] > h + 20) continue;
    const nd = playing && S.pos[a.ctl] && needs(a), col = a.cf === 2 ? '#ff5a45' : a.id === sel ? '#ffffff' : a.k === 'A' ? '#f4d968' : '#8fd0ee';
    c.fillStyle = col; c.globalAlpha = .4; for (const q of a.tr || []) { const t = proj(m, ...q); c.fillRect(t[0] - 1, t[1] - 1, 2, 2); } c.globalAlpha = 1;
    c.strokeStyle = col; c.lineWidth = 1.5; c.beginPath(); c.moveTo(...p); c.lineTo(...proj(m, a.x + Math.sin(rad(a.h)) * a.v * 60, a.y + Math.cos(rad(a.h)) * a.v * 60)); c.stroke();
    c.fillRect(p[0] - 3.5, p[1] - 3.5, 7, 7); if (a.cf) { c.strokeStyle = a.cf === 2 ? '#ff5a45' : '#ffb03a'; c.beginPath(); c.arc(...p, Math.max(10, 1.5 * NM * z), 0, 7); c.stroke(); }
    if (mini) { c.font = '10px B612,sans-serif'; c.fillText(AIRL[a.al][1].slice(0, 3).toUpperCase() + a.num, p[0] + 6, p[1] - 6); continue; }
    const l1 = a.cs + (a.wk !== 'M' ? ' H' : ''), ar = a.vs > 3 ? '↑' : a.vs < -3 ? '↓' : ' ', l2 = `${pad(Math.round(a.alt / 100), 3)}${ar}${pad(Math.round(Math.min(a.tAlt, 99900) / 100), 3)} ${Math.round(a.ias / 10)}${a.ils ? a.ils.loc ? ' LOC' : ' ILS' : ''}`, tw = Math.max(c.measureText(l1).width, c.measureText(l2).width) + 6;
    let r = null; for (const [dx, dy] of [[12, -34], [12, 8], [-12 - tw, -34], [-12 - tw, 8], [22, -54], [22, 28], [-22 - tw, -54], [-22 - tw, 28]]) { const q = [p[0] + dx, p[1] + dy, tw, 30]; if (!used.some(u => q[0] < u[0] + u[2] && u[0] < q[0] + q[2] && q[1] < u[1] + u[3] && u[1] < q[1] + q[3])) { r = q; break; } } r = r || [p[0] + 12, p[1] - 34, tw, 30]; used.push(r);
    c.strokeStyle = '#4e8180'; c.lineWidth = 1; c.beginPath(); c.moveTo(...p); c.lineTo(r[0] + (r[0] > p[0] ? 0 : tw), r[1] + 15); c.stroke(); if (nd) { c.fillStyle = '#a5230f'; c.fillRect(r[0] - 1, r[1], tw, 15); } c.fillStyle = nd ? '#fff' : col; c.fillText(l1, r[0] + 2, r[1] + 8); c.fillStyle = col; c.fillText(l2, r[0] + 2, r[1] + 22);
  }
  if (drag && drag.vec && s) { const p = proj(m, s.x, s.y); c.strokeStyle = '#ffd400'; c.lineWidth = 2; c.beginPath(); c.moveTo(...p); c.lineTo(drag.x, drag.y); c.stroke(); c.font = '700 18px B612,sans-serif'; c.fillStyle = '#ffd400'; c.fillText(pad(drag.hdg, 3) + '°', drag.x + 14, drag.y - 18); }
}

/* ---------- fitas e comandos ---------- */
const NEXT = { pushback: ['Pushback', 'push'], 'táxi': ['Táxi', 'taxi'], 'cruzar pista': ['Cruzar', 'cross'], pouso: ['Pouso', 'land'], 'ir à Torre': ['Torre', 'tower'], descida: ['Via STAR', 'viastar'], subida: ['Subir FL240', 'alt', { v: 24000 }], 'aproximação': ['ILS', 'ils'] };
function quick(a) {
  const n = needs(a); if (!S.pos[a.ctl]) return null;
  if (!n && a.st === 'air' && a.ctl === 'a' && a.nav.m === 'hdg') return a.k === 'A' && !a.ils && crosses(a, CFG[S.cfg].arr) ? [`ILS ${CFG[S.cfg].arr}`, 'ils', { rw: CFG[S.cfg].arr }] : a.ils ? null : ['Reassumir', 'resume'];
  if (!n) return null;
  if (n === 'decolagem') { const w = Math.ceil(wakeLeft(a)), oc = occupied(a.rw, a.id) || crossing(RW[a.rw].k); return a.st === 'lined' ? [w ? `Esteira ${w}s` : 'Decolar', 'takeoff'] : oc ? ['Alinhar', 'lineup'] : [w ? `Alinhar ${w}s` : 'Decolar', w ? 'lineup' : 'takeoff']; }
  if (n === 'impasse') return ['Ver', '_see'];
  const q = NEXT[n]; return q ? q[1] === 'ils' ? [`ILS ${CFG[S.cfg].arr}`, 'ils', { rw: CFG[S.cfg].arr }] : q : null;
}
function status(a) {
  const n = needs(a), w = Math.floor(S.t - (a.nw || S.t)); if (n && S.pos[a.ctl]) return [`pede ${n}${w > 45 ? ` há ${w < 90 ? w + ' s' : Math.floor(w / 60) + ' min'}` : ''}`, 1];
  if (a.st === 'air') { const [d] = rwDist(a, a.rw); if (a.k === 'A' && a.ils && a.ils.loc) return [`final ${a.rw}, ${d.toFixed(1)} NM${a.cl ? ', pouso autorizado' : ''}`]; return [`${fl(a.alt)}, ${Math.round(a.ias)} nós${a.nav.m === 'ga' ? ', arremetendo' : a.ils ? a.nav.m === 'hdg' && !crosses(a, a.ils.rw) ? `, ILS ${a.ils.rw} autorizado, mas a proa não cruza o eixo` : `, ILS ${a.ils.rw} autorizado` : a.nav.m === 'hdg' ? ', em vetor' : ''}`]; }
  return [{ park: 'no portão, pushback ' + clock(a.eobt || S.t), push: 'em pushback', reqpush: 'pronto no portão', reqtaxi: 'aguarda táxi', taxi: a.stop ? 'mantendo posição' : a.gw ? 'dando passagem' : a.blk ? 'atrás de tráfego' : a.k === 'D' ? 'taxiando para ' + a.hp : 'taxiando para ' + a.stand, hold: 'ponto de espera', lineup: 'alinhando', lined: 'alinhado', roll: 'decolando', land: 'pousando', exit: a.atHold ? 'antes da ' + CFG[S.cfg].dep : 'livrando a pista', in: 'estacionado' }[a.st] || ''];
}
function strips() {
  const G = { g: [], t: [], a: [], p: [] };
  for (const a of S.ac) { if (a.st === 'in') continue; if (a.st === 'park') { if (S.pos.g && a.eobt - S.t < 720) G.p.push(a); continue; } if (a.st === 'air' && a.k === 'A' && a.ctl === 'a' && !S.pos.a) { if (S.pos.t && a.ils && a.ils.loc) G.t.push(a); continue; } const c = a.st === 'push' || a.st === 'taxi' && a.k === 'D' ? 'g' : a.ctl; if (S.pos[c]) G[c].push(a); }
  const o = a => (needs(a) && S.pos[a.ctl] ? 0 : 1e6) + (a.st === 'air' && a.k === 'A' ? rwDist(a, a.rw)[0] * 100 : (needs(a) ? a.nw : a.w) - S.t0 + 5e4); let h = '';
  for (const [k, t] of [['a', 'Controle São Paulo 129,750'], ['t', 'Torre 132,750'], ['g', 'Solo 121,700'], ['p', 'Próximos pushbacks']]) {
    if (!G[k].length) { if (S.pos[k]) h += `<h3>${t}: sem tráfego</h3>`; continue; }
    h += `<h3>${t}</h3>` + G[k].sort((a, b) => k === 'p' ? a.eobt - b.eobt : o(a) - o(b)).map(a => { const q = quick(a), [s, n] = status(a); return `<div class="st ${a.k}${a.id === sel ? ' sel' : ''}${a.cf === 2 ? ' cf' : ''}"><button class="i" data-s="${a.id}"><b>${esc(a.cs)}</b><i class="r">${a.ty}/${a.wk}</i><i class="${n ? 'n' : ''}">${esc(s)}</i><i class="r">${a.k === 'D' ? esc(a.city) + ' ' + a.sid : a.st === 'air' && S.pos.a && a.star ? a.star : a.stand ? 'pos. ' + a.stand : esc(a.city)}</i></button>${q ? `<button class="q" data-c="${q[1]}" data-i="${a.id}" data-o='${q[2] ? JSON.stringify(q[2]) : ''}'>${q[0]}</button>` : ''}</div>`; }).join('');
  }
  return h;
}
function panel() {
  const a = byId(sel); if (!a) return `<h2>Nenhum avião selecionado</h2><p>Toque em uma fita ou em um avião no mapa.</p>`;
  const b = (t, c, o, k = '') => `<button class="${k}" data-c="${c}" data-i="${a.id}" data-o='${o ? JSON.stringify(o) : ''}'>${t}</button>`, on = S.pos[a.ctl]; let h = `<h2>${esc(a.cs)}</h2><p>${AIRL[a.al][0]}, ${a.ty}, ${a.k === 'D' ? 'para' : 'de'} ${esc(a.city)}. ${cap(status(a)[0])}.</p>`;
  const row = (s, t = '', k = '') => s ? `<div class="row ${k}">${t ? `<small>${t}</small>` : ''}${s}</div>` : '';
  if (a.st === 'park' && S.pos.g) return h + row(b('Chamar agora', '_early'));
  if (!on && !(a.st === 'taxi' && S.pos.g)) return h + `<p>Fora da sua frequência.</p>`;
  if (a.st === 'reqpush') h += row(b('Aprovar pushback', 'push', 0, 'main'));
  if (['reqtaxi', 'taxi'].includes(a.st) || a.st === 'exit' && a.ctl === 'g') {
    if (a.st !== 'taxi') h += row(b(a.k === 'D' ? `Táxi para ${a.hp}, pista ${a.rw}` : `Táxi à posição ${a.stand}`, 'taxi', 0, 'main'));
    if (a.k === 'D') h += row(Object.keys(HP[a.rw]).map(p => b(p, a.st === 'taxi' ? 'taxi' : '_hp', { hp: p }, a.hp === p ? 'main' : '')).join(''), 'Ponto de espera');
    h += row(b('Ajustar rota', '_via') + (a.st === 'taxi' ? (a.stop || a.gw ? b('Prosseguir', 'go', 0, 'main') : b('Manter posição', 'stop')) + b('Dar passagem', '_give') : ''));
  }
  if (a.st === 'exit' && a.ctl === 't') h += row(a.atHold ? b('Cruzar pista ' + CFG[S.cfg].dep, 'cross', 0, 'main') : '');
  if (a.st === 'taxi' && a.atHold && a.k === 'A' && S.pos.t) h += row(b('Cruzar pista', 'cross', 0, 'main'));
  if (['hold', 'lineup', 'lined'].includes(a.st)) { const w = Math.ceil(wakeLeft(a)); h += row((a.st === 'hold' ? b('Alinhar e manter', 'lineup') : '') + (a.cto ? b('Cancelar decolagem', 'cancel', 0, 'warn') : b(w ? `Decolar (esteira ${w}s)` : 'Autorizar decolagem', 'takeoff', 0, w ? '' : 'main'))); }
  if (a.st === 'air' && a.ctl === 't' && a.k === 'A') h += row((a.cl ? '' : b('Autorizar pouso ' + a.rw, 'land', 0, 'main')) + (a.nav.m === 'ga' ? '' : b('Arremeter', 'ga', 0, 'warn')));
  if (a.st === 'air' && a.ctl === 'a') {
    const m0 = mag(a.nav.m === 'hdg' ? a.nav.h : a.h), t = d => ((m0 + d + 719) % 360) + 1, A = a.k === 'A', C = CFG[S.cfg];
    const loc = a.ils && a.ils.loc, il = r => a.ils && a.ils.rw === r ? b(`Cancelar ILS ${r}`, 'noils', 0, 'warn') : b('Autorizar ILS ' + r, 'ils', { rw: r }, r === C.arr && !a.ils ? 'main' : '');
    if (A) h += row((loc || aligned(a) ? b('Transferir para a Torre', 'tower', 0, 'main') : '') + (loc ? b('Cancelar ILS', 'noils', 0, 'warn') : il(C.arr) + il(C.alt)));
    h += row((['hdg', 'hold', 'dct'].includes(a.nav.m) ? b('Reassumir navegação', 'resume', 0, a.ils ? '' : 'main') : '') + (A && a.star && a.nav.m === 'star' && !a.via ? b('Descer via STAR', 'viastar') : ''));
    h += row([-90, -30, -10, 10, 30, 90].map(d => b((d < 0 ? '↶' : '↷') + pad(t(d), 3), 'hdg', { v: t(d), turn: Math.sign(d) })).join(''), `Proa atual ${pad(m0, 3)}`, 'k');
    h += row((A ? [6000, 7000, 8000, 9000, 10000, 12000] : [7000, 10000, 13000, 16000, 20000, 24000]).map(v => b(v < 8500 ? v : 'FL' + pad(v / 100, 3), 'alt', { v }, a.tAlt === v ? 'main' : '')).join(''), 'Altitude', 'k');
    h += row((A ? [160, 180, 200, 220, 250, 0] : [210, 250, 290, 0]).map(v => b(v || 'Livre', 'spd', { v }, (a.tSpd || 0) === v ? 'main' : '')).join(''), 'Velocidade (nós)', 'k');
    const L = A ? STARS[S.cfg][a.gate][1].map(q => q[0]).slice(-5).concat(APPR[C.arr].via.slice(1).map(q => q[0]), 'ISIMU') : SIDS[S.cfg][a.gate][1]; h += row([...new Set(L)].map(f => b(f, 'dct', { f })).join(''), 'Direto', 'k'); if (A) h += row(b('Espera em ' + C.star, 'hold', { f: C.star }));
  }
  return h;
}
const htmlOf = new Map(); function put(id, h) { if (htmlOf.get(id) !== h) { htmlOf.set(id, h); $(id).innerHTML = h; } }
let press = false; aside.addEventListener('pointerdown', () => press = true); for (const e of ['pointerup', 'pointercancel']) addEventListener(e, () => setTimeout(() => { press = false; }, 60));
function refresh() {
  if (!playing) return; $('clock').textContent = clock(S.t); $('score').textContent = S.score + ' pts'; const C = CFG[S.cfg];
  $('atis').textContent = `${S.atis} · pouso ${C.arr}, decolagem ${C.dep} · ${pad(S.wind.d, 3)}°/${S.wind.k} nós · QNH ${S.qnh}`;
  if (press) return; put('cmd', panel()); put('strips', strips()); put('radio', S.log.slice(-40).reverse().map(l => `<p class="${l.k}"><b>${clock(l.t)}</b> ${esc(l.k === 'c' ? l.f + ': ' : '')}${esc(l.x)}</p>`).join(''));
}
function select(id, go) { sel = id; const a = byId(id); if (a) { const v = a.st === 'air' && a.alt > ELEV + 1700 ? 'radar' : 'solo'; if (go && v !== view) setView(v); if (innerWidth <= 860) aside.dataset.t = 'cmd'; if (go) { if (view === 'solo' && W < 600 && cam.solo.z < .2) { cam.solo.z = .24; cam.solo.x = a.x; cam.solo.y = a.y; cam.user = 1; } const c = cam[view], m = mat(c, W, H), p = proj(m, a.x, a.y); if (p[0] < 40 || p[0] > W - 60 || p[1] < 40 || p[1] > H - 50) { c.x = a.x; c.y = a.y; cam.user = 1; } } } tabs(); refresh(); }
const tabs = () => document.querySelectorAll('nav button').forEach(b => b.setAttribute('aria-pressed', b.dataset.tab === aside.dataset.t));
function setView(v) { view = v; $('view').textContent = v === 'solo' ? 'Radar' : 'Aeroporto'; }
aside.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return; if (b.dataset.tab) { aside.dataset.t = b.dataset.tab; tabs(); return; } if (b.dataset.s) { press = false; return select(+b.dataset.s, true); }
  const c = b.dataset.c, a = byId(+b.dataset.i); if (!c || !a) return; const o = b.dataset.o ? JSON.parse(b.dataset.o) : undefined;
  if (c === '_early') { a.eobt = S.t; } else if (c === '_hp') a.hp = o.hp; else if (c === '_see') select(a.id, true);
  else if (c === '_via') { select(a.id, true); if (a.st === 'exit') a.lim = a.lim; mode = { k: 'via', id: a.id, via: [], nl: planTaxi(a) }; showMode(); }
  else if (c === '_give') { mode = { k: 'give', id: a.id }; showMode(); }
  else { cmd(a.id, c, o); taught = true; }
  press = false; refresh();
});
function showMode() { const m = $('mode'); m.hidden = !mode; $('stage').classList.toggle('m', !!mode); if (!mode) return; m.firstElementChild.textContent = mode.k === 'via' ? (mode.nl ? `Rota: ${viaNames(mode.nl).join(', ')}. Toque nas taxiways para mudar.` : 'Sem rota por aí. Toque em outro ponto ou cancele.') : 'Toque no avião que deve passar primeiro.'; m.querySelector('[data-m=ok]').hidden = mode.k !== 'via' || !mode.nl; }
$('mode').addEventListener('click', e => { const k = e.target.dataset.m; if (!k) return; if (k === 'ok') { const a = byId(mode.id); if (a) { const nl = planTaxi(a, mode.via); cmd(a.id, 'taxi', nl ? { nl } : {}); } } mode = null; showMode(); refresh(); });

/* ---------- ponteiro ---------- */
let drag = null; const ptr = new Map();
const hit = (X, Y) => { const m = mat(cam[view], W, H); let b = 0, bd = 30; for (const a of S.ac) { const air = a.st === 'air'; if (view === 'radar' && !air || view === 'solo' && air && a.alt > ELEV + 1700) continue; const p = proj(m, a.x, a.y), d = hyp(p[0] - X, p[1] - Y) + (a.st === 'park' || a.st === 'in' ? 12 : 0); if (d < bd) { bd = d; b = a.id; } } return b; };
const pos = e => { const r = map.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
map.addEventListener('pointerdown', e => {
  if (!playing) return; try { map.setPointerCapture(e.pointerId); } catch { /* ponteiro sintético */ } const [x, y] = pos(e); ptr.set(e.pointerId, [x, y]);
  if (ptr.size === 2) { const [p, q] = [...ptr.values()]; drag = { pinch: hyp(p[0] - q[0], p[1] - q[1]), z: cam[view].z }; return; }
  const a = byId(sel); drag = { x0: x, y0: y, x, y, cx: cam[view].x, cy: cam[view].y, vec: view === 'radar' && a && a.st === 'air' && a.ctl === 'a' && S.pos.a && hit(x, y) === sel, moved: false };
});
map.addEventListener('pointermove', e => {
  if (!ptr.has(e.pointerId) || !drag) return; const [x, y] = pos(e); ptr.set(e.pointerId, [x, y]);
  if (drag.pinch && ptr.size === 2) { const [p, q] = [...ptr.values()]; zoom(drag.z * hyp(p[0] - q[0], p[1] - q[1]) / drag.pinch / cam[view].z, (p[0] + q[0]) / 2, (p[1] + q[1]) / 2); return; } if (drag.pinch) return;
  drag.x = x; drag.y = y; if (hyp(x - drag.x0, y - drag.y0) > 9) drag.moved = true; if (!drag.moved) return;
  const c = cam[view], m = mat(c, W, H); if (drag.vec) { const a = byId(sel); if (!a) return; const w = unproj(m, x, y); drag.hdg = Math.round(mag(brg(a.x, a.y, ...w)) / 5) * 5 || 360; return; }
  const p = unproj(m, drag.x0, drag.y0), q = unproj(m, x, y); c.x = drag.cx + p[0] - q[0]; c.y = drag.cy + p[1] - q[1]; cam.user = 1;
});
const up = e => {
  if (!ptr.delete(e.pointerId) || !drag) return; const d = drag; if (ptr.size) return; drag = null; if (d.pinch || e.type === 'pointercancel') return;
  if (d.moved) { if (d.vec && d.hdg) { cmd(sel, 'hdg', { v: d.hdg }); refresh(); } return; }
  const h = hit(d.x0, d.y0);
  if (mode && mode.k === 'via') { const w = unproj(mat(cam.solo, W, H), d.x0, d.y0); const near = D.nodes.map((p, i) => [hyp(p[0] - w[0], p[1] - w[1]), i]).filter(([q, i]) => q < Math.max(90, 34 / cam.solo.z) && !standNode.has(i) && !RWN.has(i) && ADJ[i].length > 1).sort((p, q) => p[0] - q[0]).slice(0, 14), a = byId(mode.id); let ok = false; if (a) for (const [, i] of near) { const v = [...mode.via, i], nl = planTaxi(a, v); if (nl) { mode.via = v; mode.nl = nl; ok = true; break; } } if (!ok) toast(near.length ? 'O avião não consegue passar por aí.' : 'Toque em cima de uma taxiway.', 'w'); showMode(); return; }
  if (mode && mode.k === 'give') { if (h && h !== mode.id) { cmd(mode.id, 'give', { id: h }); mode = null; showMode(); } return; }
  if (h) select(h); else { sel = 0; if (innerWidth <= 860) aside.dataset.t = 'strips'; tabs(); refresh(); }
};
map.addEventListener('pointerup', up); map.addEventListener('pointercancel', up);
function zoom(f, X = W / 2, Y = H / 2) { const c = cam[view], a = unproj(mat(c, W, H), X, Y), lo = view === 'solo' ? .05 : .002, hi = view === 'solo' ? 4 : .05; c.z = clamp(c.z * f, lo, hi); const b = unproj(mat(c, W, H), X, Y); c.x += a[0] - b[0]; c.y += a[1] - b[1]; cam.user = 1; }
map.addEventListener('wheel', e => { e.preventDefault(); if (playing) zoom(Math.exp(-e.deltaY * .0014), ...pos(e)); }, { passive: false });
$('zin').onclick = () => zoom(1.5); $('zout').onclick = () => zoom(1 / 1.5); $('fit').onclick = () => { cam.user = 0; cam[view] = fit(view); };
$('view').onclick = inset.onclick = () => setView(view === 'solo' ? 'radar' : 'solo');

/* ---------- som ---------- */
let ac = null; const beep = (f, d = .09) => { if (!sound || !ac || ouve) return; try { const o = ac.createOscillator(), g = ac.createGain(); o.frequency.value = f; g.gain.setValueAtTime(.06, ac.currentTime); g.gain.exponentialRampToValueAtTime(.0001, ac.currentTime + d); o.connect(g).connect(ac.destination); o.start(); o.stop(ac.currentTime + d); } catch { /* sem áudio */ } };
function voice(t, k) { if (ouve || k === 'c' && performance.now() - falei < 1500) return; if (!sound || !window.speechSynthesis || speed > 2) return; try { if (speechSynthesis.pending) return; const u = new SpeechSynthesisUtterance(t.replace(/QNH/g, 'Q N H').replace(/\b(\d\d)([LR])\b/g, (_, n, l) => n.split('').join(' ') + (l === 'L' ? ' esquerda' : ' direita'))); u.lang = 'pt-BR'; u.rate = 1.15; u.pitch = k === 'c' ? 1 : .85; const falta = 800 - (performance.now() - solto); if (falta > 0) setTimeout(() => { if (!ouve && sound && playing) speechSynthesis.speak(u); }, falta); else speechSynthesis.speak(u); } catch { /* sem voz */ } }
$('snd').onclick = () => { sound = !sound; $('snd').setAttribute('aria-pressed', sound); try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); ac.resume(); if (!sound && window.speechSynthesis) speechSynthesis.cancel(); } catch { sound = false; } beep(880); };
function toast(t, k = '') { const p = document.createElement('p'); p.textContent = t; p.className = k; $('toast').append(p); while ($('toast').children.length > 3) $('toast').firstChild.remove(); setTimeout(() => p.remove(), 5200); }
function feed() {
  for (const l of S.log) if (l.t > lastLog) { if (l.k === 'w') { toast(l.x, 'w'); beep(300, .3); } else if (l.k === 'p') { const a = byId(l.id); if (a && needs(a) && S.pos[a.ctl]) beep(740); } const a = byId(l.id); if (l.f === 'ATIS' || l.k === 'c' || a && S.pos[a.ctl]) voice(l.x, l.k); }
  if (S.log.length) lastLog = Math.max(lastLog, S.log[S.log.length - 1].t); for (const e of S.ev) if (e.t > lastEv && Math.abs(e.n) >= 30 && e.n < 0) toast(`${e.why} (${e.n})`, 'w'); if (S.ev.length) lastEv = Math.max(lastEv, S.ev[S.ev.length - 1].t);
}

/* ---------- comando de voz ---------- */
const Rec = window.SpeechRecognition || window.webkitSpeechRecognition; let rec = null, fim = 0;
function balao(t, s = '', e = 0) { const f = $('fala'); f.innerHTML = `${esc(t)}${s ? `<small>${esc(s)}</small>` : ''}`; f.className = e ? 'e' : ''; f.hidden = false; clearTimeout(fim); if (!ouve) fim = setTimeout(() => { f.hidden = true; }, e ? 15000 : 6000); }
const exemplo = () => { const a = asking()[0] || byId(sel), n = a && needs(a); if (!a) return 'Diga o voo e a instrução.'; return `Exemplo: “${a.cs}, ${{ pushback: 'autorizado pushback', 'táxi': a.k === 'D' ? `táxi ao ponto de espera ${a.hp}` : 'autorizado táxi', decolagem: 'autorizado decolagem', 'cruzar pista': 'cruze a pista', pouso: 'autorizado pouso', 'ir à Torre': 'contate a Torre', descida: 'desça via STAR', subida: 'suba para o nível 240', 'aproximação': `autorizado ILS ${a.k === 'A' ? CFG[S.cfg].arr.replace('L', ' esquerda').replace('R', ' direita') : ''}` }[n] || (a.st === 'air' ? 'proa 090' : 'mantenha posição')}”`; };
function cumpre(l) { // executa só o que o painel daquele avião permite agora
  falei = performance.now(); const r = VOZ.melhor(l, sel); if (r.erro) { balao(`“${r.txt}”`, r.erro + ' Nada foi enviado.', 1); beep(220, .25); return r; }
  sel = r.a.id; const feito = [], nao = [];
  for (const { n, o = {} } of r.cmds) {
    const p = panel(), tem = c => p.includes(`data-c="${c}"`); let q = o, ok = tem(n);
    if (n === 'taxi') { ok = ok || tem('_via'); q = o.hp ? { hp: o.hp } : {}; if (ok && o.letras && o.letras.length) { const hp = r.a.hp; if (o.hp) r.a.hp = o.hp; const nl = VOZ.rota(r.a, o.letras); if (nl) q.nl = nl; else { ok = false; r.a.hp = hp; } } }
    else if (n === 'give') ok = tem('_give'); else if (n === 'ils' && r.a.ils && r.a.ils.rw === o.rw) { feito.push('ILS já autorizado'); continue; }
    if (!ok) { nao.push(VOZ.DIZ[n]); continue; } cmd(r.a.id, n, q); taught = true; feito.push(VOZ.DIZ[n]);
  }
  if (nao.length) { say(r.a.cs, `Impossível agora, ${r.a.cs}: ${nao.join(', ')}.`, r.a, 'w'); }
  balao(`“${r.txt}”`, `${r.a.cs}: ${[feito.join(', '), nao.length ? 'não cumpriu ' + nao.join(', ') : ''].filter(Boolean).join('; ')}`, nao.length && !feito.length); refresh(); return r;
}
/* iPhone: o modo contínuo trava, então cada frase usa um reconhecedor novo; fora do Safari pode não haver serviço de voz */
const IOS = /iP(hone|ad|od)/.test(navigator.userAgent) || navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1;
let conclui = null, turno = 0, ouviu = false, solto = -1e9; // turno: escuta atual; ouviu: o microfone já funcionou nesta visita; solto: quando foi liberado
function ditado(abre) { $('dita').hidden = !abre; if (abre) { $('fala').hidden = true; $('ditado').value = ''; $('ditado').focus(); } else $('ditado').blur(); }
function semVoz(t, s) { ditado(true); balao(t, s, 1); }
const ERROS = { 'not-allowed': ['O microfone está bloqueado.', IOS ? 'No Safari, toque no botão à esquerda do endereço, Ajustes do Site, Microfone, Permitir. Enquanto isso, use o campo acima.' : 'Permita o microfone no cadeado ao lado do endereço. Na versão do Claude ele pode não funcionar: use o link do site.'], 'service-not-allowed': ['O reconhecimento de voz não está disponível aqui.', IOS ? 'Abra o site no Safari, não pelo ícone da tela de início, e ative a Siri e o Ditado nos Ajustes. Enquanto isso, use o campo acima.' : 'Abra o jogo no Chrome ou no Edge.'], 'audio-capture': ['O microfone não respondeu.', 'Feche outros apps que usam o microfone e tente de novo.'], network: ['Sem conexão com o serviço de voz.', 'Confira a internet e tente de novo.'] };
function junta(res) { // resultados → até 5 versões da frase inteira
  const f = []; for (const x of res) { const l = [...x].map(y => y.transcript.trim()).filter(Boolean); if (!l.length) continue; const u = f[f.length - 1]; if (u && u[0].length > 8 && l[0].startsWith(u[0])) f.pop(); f.push(l); } // alguns celulares repetem a frase desde o começo
  return f.length ? [0, 1, 2, 3, 4].map(i => f.map(l => l[i] || l[0]).join(' ')) : [];
}
let semOuvido = false, sessao = null;
const rotulo = (t, on) => { $('mic').setAttribute('aria-pressed', on); $('mic').lastChild.textContent = t; };
async function escutaPropria(refez = 0) { // reconhecedor embutido: iPhone e navegadores sem voz
  const meu = ++turno, vale = () => meu === turno && ouve && playing; let espera = 0, passo = 0, limite = 0, ultimaParcial = '';
  const para = () => { if (meu === turno) turno++; clearInterval(passo); clearTimeout(espera); clearTimeout(limite); ouve = false; conclui = null; sessao = null; solto = performance.now(); rotulo('Falar', false); };
  ditado(false); ouve = true; rotulo('Preparando', true); conclui = () => { const s = sessao; if (s) s.termina(); else if (meu === turno) { para(); $('fala').hidden = true; } };
  try { const f = window.speechSynthesis; if (f && (f.speaking || f.pending)) f.cancel(); } catch { /* sem voz */ }
  const mic = OUVIDO.abre(); mic.catch(() => {}); const t0 = performance.now(), nova = !OUVIDO.pronto;
  const conta = () => { if (!vale()) { clearInterval(passo); return; } balao(`Preparando o reconhecedor de voz… ${Math.round((performance.now() - t0) / 1000)} s`, 'Só na primeira vez ele baixa 38 MB. Permita o microfone, se for pedido. Pode continuar jogando.'); };
  if (nova) { conta(); passo = setInterval(conta, 1000); }
  try { await mic; } catch (e) { if (meu !== turno) return; para(); return playing && semVoz(...(e && e.name === 'NotAllowedError' ? ERROS['not-allowed'] : ['Não consegui abrir o microfone.', `Use o campo acima. Código: ${e && (e.name + ' ' + e.message)}`])); }
  try { await OUVIDO.carrega(); } catch (e) { if (meu !== turno) return; para(); semOuvido = true; OUVIDO.fecha(); return playing && semVoz('O reconhecedor de voz não carregou.', `${Rec ? 'Toque em “Falar” para tentar o do navegador, ou use' : 'Use'} o campo acima. Código: ${e && e.message}`); }
  clearInterval(passo); if (meu === turno && !playing) return para(); if (!vale()) return;
  try {
    sessao = OUVIDO.ouve(VOZ.gramatica(), {
      parcial: t => { if (!vale()) return; if (t !== ultimaParcial) { ultimaParcial = t; clearTimeout(espera); } balao(VOZ.traduz(t) || 'Ouvindo…'); },
      trecho: t => { if (!vale()) return; ultimaParcial = t; const x = VOZ.traduz(t); balao(x || 'Ouvindo…'); clearTimeout(espera); if (x && !VOZ.melhor([x], sel).erro) espera = setTimeout(() => sessao && sessao.termina(), 900); }, // completa: dá uma folga para emendar outra instrução
      fim: t => { if (meu !== turno) return; const x = VOZ.traduz(t); para(); if (!playing) return; if (x) cumpre([x]); else balao('Não ouvi nada.', exemplo(), 1); },
      mudo: () => { if (meu !== turno) return; para(); OUVIDO.fecha(); if (!playing) return; if (refez < 2) escutaPropria(refez + 1); else semVoz('O microfone parou de enviar som.', 'Recarregue a página ou use o campo acima. Código: mudo'); }
    });
  } catch (e) { para(); return semVoz('A voz falhou.', `Código: ${e && e.message}`); }
  rotulo('Ouvindo', true); balao('Ouvindo…', exemplo()); limite = setTimeout(() => sessao && sessao.termina(), 20000);
}
document.addEventListener('visibilitychange', () => { if (document.hidden) { if (sessao) { sessao.larga(); sessao = null; turno++; ouve = false; conclui = null; rotulo('Falar', false); $('fala').hidden = true; } OUVIDO.fecha(); } });
function escuta() {
  if (ouve || !playing) return; if ((IOS || !Rec) && !semOuvido) { escutaPropria(); return; } if (!Rec) return semVoz('Este navegador não reconhece voz.', 'Use o campo acima ou abra o site no Safari ou no Chrome.');
  ditado(false); let antes = [], agora = [], parou = false, tenta = 0, espera = 0;
  const meu = ++turno, vale = () => meu === turno && ouve; let vezes = 0, vigia = 0; const passos = []; // passos: o que o navegador avisou, para explicar a falha
  const tudo = () => !agora.length ? antes : !antes.length ? agora : agora.map((x, i) => (antes[i] || antes[0]) + ' ' + x);
  const fecha = (erro, acabou) => {
    if (meu !== turno) return; turno++; solto = performance.now(); clearTimeout(vigia); clearTimeout(espera); const R = rec, l = [...new Set(tudo())]; ouve = false; rec = conclui = null; $('mic').setAttribute('aria-pressed', false); $('mic').lastChild.textContent = 'Falar';
    if (!acabou) try { R && R.abort(); } catch { /* já parou */ } try { ac && sound && ac.resume(); } catch { /* sem áudio */ }
    if (!playing) return; if (l.length) return cumpre(l);
    if (IOS && !ERROS[erro] && (!parou || !passos.includes('som'))) return semVoz('O microfone do iPhone não respondeu.', ouviu ? `Recarregue a página ou use o campo acima. Código: ${[...passos, erro || 'fim'].join(', ')}` : `Se abriu o jogo por outro app, use “Abrir no Safari”. Enquanto isso, use o campo acima. Código: ${[...passos, erro || 'fim'].join(', ')}`);
    if (erro === 'aborted') { $('fala').hidden = true; return; } if (!erro || erro === 'no-speech') return balao('Não ouvi nada.', exemplo(), 1);
    const m = ERROS[erro] || ['A voz falhou.', erro]; IOS || /not-allowed/.test(erro) ? semVoz(...m) : balao(...m, 1);
  };
  // o iPhone às vezes não religa o microfone depois da primeira fala ou de um som: descarta o reconhecedor e abre outro
  const religa = () => {
    if (!IOS || parou || tenta >= 3 || !vale()) return false; tenta++; passos.push('religou'); clearTimeout(espera); clearTimeout(vigia); balao('Religando o microfone…', 'Espere “Ouvindo” e repita.'); const R = rec; rec = null; try { R && R.abort(); } catch { /* já parou */ }
    espera = setTimeout(() => { if (!vale()) return; if (!playing) return fecha(''); try { abre(); } catch { religa() || fecha('audio-capture'); } }, 250 * tenta); return true;
  };
  const abre = () => {
    const R = rec = new Rec(); let erro = ''; R.lang = 'pt-BR'; R.interimResults = true; R.continuous = !IOS; R.maxAlternatives = 5;
    R.onstart = () => { passos.push('início'); if (tenta && !tudo().length) balao('Ouvindo…', 'Pode falar.'); }; R.onaudiostart = () => { passos.push('áudio'); }; R.onsoundstart = R.onspeechstart = () => { passos.includes('som') || passos.push('som'); clearTimeout(vigia); };
    R.onresult = e => { if (rec !== R) return; clearTimeout(vigia); const l = junta(e.results); if (l.length) { agora = l; ouviu = true; clearTimeout(espera); } balao((tudo()[0] || 'Ouvindo…')); };
    R.onerror = e => { erro = e.error; if (rec === R && /not-allowed/.test(erro)) fecha(erro); };
    R.onend = () => {
      if (rec !== R) return; const l = tudo();
      // terminou sozinho no meio da instrução (só o nome do voo, por exemplo): continua ouvindo
      if (IOS && !parou && l.length && (!erro || erro === 'no-speech') && vezes < 3 && VOZ.melhor(l, sel).erro) { antes = l; agora = []; vezes++; try { abre(); return; } catch { /* sem novo toque o iPhone pode recusar */ } }
      if (!l.length && (erro === 'aborted' || erro === 'audio-capture' || performance.now() - t0 < 1500) && religa()) return;
      fecha(erro, true);
    };
    const t0 = performance.now(); R.start();
    if (IOS && ouviu) { clearTimeout(espera); espera = setTimeout(() => { if (rec === R && !tudo().length) religa() || fecha(''); }, passos.includes('som') ? 6000 : 4000); }
  };
  conclui = () => { if (parou) return; parou = true; const R = rec; try { R && R.stop(); } catch { /* já parou */ } setTimeout(() => { if (vale()) fecha(''); }, IOS ? 1200 : 2500); }; // o serviço às vezes não avisa que terminou
  let tocava = false; ouve = true; try { const f = window.speechSynthesis; if (f && (f.speaking || f.pending)) { f.cancel(); tocava = true; } if (ac && ac.state === 'running') { ac.suspend(); tocava = true; } } catch { /* sem áudio */ }
  const falta = !IOS || !ouviu ? 0 : Math.max(tocava ? 300 : 0, 500 - (performance.now() - solto)); // dá tempo de o som ou a escuta anterior soltarem o microfone
  if (falta > 0) espera = setTimeout(() => { if (vale() && !parou) try { abre(); } catch { religa() || fecha('audio-capture'); } }, falta);
  else try { abre(); } catch { fecha('service-not-allowed'); return; }
  $('mic').setAttribute('aria-pressed', true); $('mic').lastChild.textContent = 'Ouvindo'; balao('Ouvindo…', exemplo());
  // em alguns navegadores do iPhone nada acontece; o prazo dá tempo de responder aos pedidos de permissão
  if (IOS) vigia = setTimeout(() => { if (!vale()) return; balao('Ainda não ouvi nada.', 'Permita o microfone, se for pedido, ou toque no botão de teclado.'); vigia = setTimeout(() => { if (vale()) fecha('service-not-allowed'); }, 15000); }, 8000);
}
const envia = () => { if (conclui) conclui(); };
const teclado = () => { if (ouve) { const R = rec; if (sessao) { sessao.larga(); sessao = null; } turno++; solto = performance.now(); ouve = false; rec = conclui = null; $('mic').setAttribute('aria-pressed', false); $('mic').lastChild.textContent = 'Falar'; try { R && R.abort(); } catch { /* já parou */ } } if (playing) ditado($('dita').hidden); }; $('ditax').onclick = () => ditado(false);
/* no iPhone o clique criado a partir do toque pode não chegar: age no próprio fim do toque e descarta o clique */
function aoTocar(b, f) {
  const roda = () => { try { f(); } catch (e) { balao('O botão falhou.', `Código: ${e && e.message || e}`, 1); } };
  b.addEventListener('touchstart', () => b.classList.add('toque'), { passive: true }); b.addEventListener('touchcancel', () => b.classList.remove('toque'));
  b.addEventListener('touchend', e => { b.classList.remove('toque'); e.preventDefault(); roda(); }, { passive: false }); return roda;
}
$('tec').onclick = aoTocar($('tec'), teclado);
$('dita').onsubmit = e => { e.preventDefault(); const t = $('ditado').value.trim(); if (!t || !playing) return; const r = cumpre([t]); if (!r.erro) ditado(false); };
{ // mouse: segurar; toque: um toque abre, outro envia
  let t0 = 0, antes = false, tipo = ''; const mic = $('mic'); mic.addEventListener('contextmenu', e => e.preventDefault());
  mic.addEventListener('pointerdown', e => { tipo = e.pointerType; if (e.pointerType !== 'mouse') return; antes = ouve; t0 = performance.now(); if (!ouve) { mic.setPointerCapture(e.pointerId); escuta(); } });
  mic.addEventListener('pointerup', e => { if (e.pointerType === 'mouse' && (antes || performance.now() - t0 > 400)) envia(); });
  const toca = aoTocar(mic, () => ouve ? envia() : escuta());
  mic.addEventListener('click', e => { if (e.detail && tipo === 'mouse') return; toca(); }); // o mouse já foi tratado acima; sobra o teclado
  addEventListener('keydown', e => { if (e.target.matches('input,select')) return; if ((e.key === 'v' || e.key === 'V') && !e.repeat && !e.ctrlKey && !e.metaKey && playing) { e.preventDefault(); escuta(); } }); addEventListener('keyup', e => { if (e.key === 'v' || e.key === 'V') envia(); });
}

/* ---------- ciclo ---------- */
let prev = performance.now(), ui = 0, sv = 0;
function frame(now) {
  requestAnimationFrame(frame); const real = Math.min(.1, (now - prev) / 1000); prev = now; if (!S) return;
  if (!demo && !paused && !S.over) { let t = real * (demo ? 3 : speed); while (t > 0) { step(Math.min(.25, t)); t -= .25; } }
  if (W > 10) { view === 'solo' ? drawSolo(cx, W, H, cam.solo) : drawRadar(cx, W, H, cam.radar); }
  if (playing && now - ui > 350) { ui = now; feed(); refresh(); guide(); const w = inset.width / dpr, h = inset.height / dpr; if (w > 10) view === 'solo' ? drawRadar(ix, w, h, fit('radar', w, h), 1) : drawSolo(ix, w, h, fit('solo', w, h), 1); if (S.over) finish(); else if (now - sv > 9000) { sv = now; save('cgru-turno', S); } }
}
let taught = true;
const asking = () => S.ac.filter(a => S.pos[a.ctl] && needs(a)).sort((a, b) => a.nw - b.nw);
function skip(max) { const end = S.t + max; while (S.t < end && !S.over && !asking().length) step(.25); }
function guide() {
  const g = $('guide'), l = asking(), q = l.map(a => [a, quick(a)]).find(x => x[1]); let t = '';
  if (!taught && q) t = `Sua vez: ${esc(q[0].cs)} pede ${esc(needs(q[0]))}. Toque no botão preto “${esc(q[1][0])}” da fita.`;
  else if (!l.length && !S.pos.a) t = 'Ninguém espera instrução agora.<button id="skip">Avançar até o próximo pedido</button>';
  aside.classList.toggle('hint', !taught); if (g.dataset.h !== t) { g.dataset.h = t; g.innerHTML = t; } g.hidden = !t;
}
$('guide').onclick = e => { if (!e.target.closest('#skip')) return; skip(1200); lastLog = S.t; const f = asking()[0]; if (f) sel = f.id; refresh(); guide(); };
$('start').onclick = e => { if (e.target !== $('start')) return; const c = e.currentTarget; c.classList.remove('nudge'); void c.offsetWidth; c.classList.add('nudge'); };
function begin(state) {
  demo = false; playing = true; paused = false; sel = 0; mode = null; showMode(); if (state) S = state; else { save('cgru-opt', opt); newShift({ pos: POS[opt.pos][2], cfg: opt.cfg, time: opt.h * 3600, dens: opt.dens, len: opt.len }); }
  if (!state) { skip(1200); const f = asking()[0]; if (f) sel = f.id; } taught = !!state; lastLog = S.t; lastEv = S.t; setSpeed(1); setView(S.pos.a && !S.pos.g ? 'radar' : 'solo'); $('start').hidden = true; $('end').hidden = true; $('app').inert = false; inset.hidden = !!(S.pos.g && !S.pos.t && !S.pos.a); aside.dataset.t = 'strips'; tabs(); cam.user = 0; resize(); setPause(false); refresh();
}
const setSpeed = v => { speed = v; $('speed').textContent = v + '×'; }, setPause = p => { paused = p; $('pause').textContent = p ? '▶' : '❚❚'; $('pause').setAttribute('aria-pressed', p); };
$('speed').onclick = () => setSpeed({ 1: 2, 2: 4, 4: 8, 8: 1 }[speed]); $('pause').onclick = () => setPause(!paused);
function finish() {
  playing = false; if (rec) rec.abort(); if (sessao) sessao.larga(); if (ouve && !rec) { sessao = null; turno++; ouve = false; conclui = null; rotulo('Falar', false); } $('fala').hidden = true; ditado(false); OUVIDO.fecha(); save('cgru-turno', null); const s = S.st, bad = S.over !== 'fim' && S.over !== 'sair', mv = s.dep + s.arr, viol = s.loss + s.inc, sc = bad ? 0 : viol ? (viol > 2 ? 1 : 2) : mv < 8 ? 5 : s.ga > 1 || s.delay > 600 ? 3 : 4, T = ['Turno interrompido', 'Operação insegura', 'Precisa de supervisão', 'Bom turno', 'Turno impecável', 'Turno curto'][sc], neg = S.ev.filter(e => e.n <= -30).slice(-6);
  $('endc').innerHTML = `<h1>${T}</h1><p>${bad ? esc(S.over) + ' ' : ''}${S.score} pontos em ${Math.round((S.t - S.t0) / 60)} minutos simulados.</p><dl>${[['Decolagens', s.dep], ['Pousos', s.arr], ['No portão', s.park], ['Arremetidas', s.ga], ['Perdas de separação', s.loss], ['Incursões em pista', s.inc]].map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('')}</dl>${neg.length ? '<h2>O que custou pontos</h2>' + neg.map(e => `<p class="src" style="margin:0 0 4px">${clock(e.t)} ${esc(e.why)} (${e.n})</p>`).join('') : mv ? '<p>Nenhuma ocorrência de segurança.</p>' : ''}<div class="go"><button class="main" id="again">Novo turno</button></div>`;
  $('end').hidden = false; $('again').onclick = home;
}
function home() { $('end').hidden = true; $('start').hidden = false; $('cont').hidden = true; $('app').inert = true; playing = false; demo = true; paused = false; view = 'solo'; cam.user = 0; newShift({ pos: {}, cfg: opt.cfg, time: opt.h * 3600, dens: 1, len: 0 }); resize(); }
$('menu').onclick = () => { setPause(true); $('quit').hidden = false; $('help').hidden = false; $('hclose').focus(); }; $('how').onclick = () => { $('quit').hidden = true; $('help').hidden = false; $('hclose').focus(); };
const closeHelp = () => { $('help').hidden = true; if (playing) setPause(false); }; $('hclose').onclick = closeHelp; $('quit').onclick = () => { $('help').hidden = true; S.over = 'sair'; finish(); };
addEventListener('keydown', e => { if (e.target.matches('input,select')) return; if (e.key === 'Escape') { if (!$('help').hidden) closeHelp(); else if (mode) { mode = null; showMode(); } else { sel = 0; refresh(); } } if (!playing) return; if (e.key === ' ' && !e.target.closest('button')) { e.preventDefault(); setPause(!paused); } else if (e.key === 't' || e.key === 'T') $('view').click(); else if (e.key === '+' || e.key === '=') zoom(1.3); else if (e.key === '-') zoom(1 / 1.3); });
document.addEventListener('visibilitychange', () => { if (document.hidden && playing) { setPause(true); save('cgru-turno', S); } });

/* ---------- tela inicial ---------- */
const chips = (id, k, L) => { $(id).innerHTML = L.map(([v, t]) => `<button data-v="${v}" aria-pressed="${String(opt[k]) === String(v)}">${t}</button>`).join(''); $(id).onclick = e => { const b = e.target.closest('button'); if (!b) return; opt[k] = typeof opt[k] === 'number' ? +b.dataset.v : b.dataset.v; for (const q of $(id).children) q.setAttribute('aria-pressed', q === b); if (k === 'h') hl(); if (k === 'h' || k === 'cfg') newShift({ pos: {}, cfg: opt.cfg, time: opt.h * 3600, dens: 1, len: 0 }); }; };
const cnt = Array.from({ length: 24 }, (_, h) => D.dep.concat(D.arr).filter(r => +r.slice(0, 2) === h).length), top = Math.max(...cnt), hl = () => { $('hlab').textContent = `${pad(opt.h)}:00, ${cnt[opt.h]} voos na hora`; };
if (!load('cgru-opt') && cnt[opt.h] < 25) opt.h = 9;
chips('pos', 'pos', Object.entries(POS).map(([k, v]) => [k, `<b>${v[0]}</b><small>${v[1]}</small>`]));
chips('hist', 'h', cnt.map((n, h) => [h, `<i style="height:${Math.round(n / top * 82)}%"></i>${h}`])); [...$('hist').children].forEach((b, h) => b.setAttribute('aria-label', `${h} horas, ${cnt[h]} voos`)); hl();
chips('cfg', 'cfg', [['10', '10L / 10R (preferencial)'], ['28', '28R / 28L']]); chips('dens', 'dens', [[.5, 'Calmo'], [1, 'Real'], [1.5, 'Intenso']]); chips('len', 'len', [[30, '30 min'], [60, '1 hora'], [0, 'Sem limite']]);
$('play').onclick = () => begin(); const old = load('cgru-turno'); if (old && old.v === 1 && old.ac) { $('cont').hidden = false; $('cont').onclick = () => begin(old); }
$('app').inert = true; const hot = window.claude && window.claude.hot; let resumed = false;
newShift({ pos: {}, cfg: opt.cfg, time: opt.h * 3600, dens: 1, len: 0 });
if (hot) { try { hot.snapshot(() => playing ? { S } : {}); const st = d => { if (d && d.S && d.S.v === 1 && !resumed) { resumed = true; begin(d.S); } }; hot.ready ? hot.ready(st) : st(hot.data); } catch { /* fora do claude.ai */ } }
tabs(); resize(); requestAnimationFrame(frame);
}
