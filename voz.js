/* Voz: transforma a fala reconhecida em instruções. Não acessa a página. */
const VOZ = (() => {
  const fold = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const U = { zero: 0, um: 1, uma: 1, uno: 1, dois: 2, duas: 2, tres: 3, quatro: 4, cinco: 5, seis: 6, meia: 6, sete: 7, oito: 8, nove: 9 };
  const T = { dez: 10, onze: 11, doze: 12, treze: 13, quatorze: 14, catorze: 14, quinze: 15, dezesseis: 16, dezessete: 17, dezoito: 18, dezenove: 19 };
  const Z = { vinte: 20, trinta: 30, quarenta: 40, cinquenta: 50, sessenta: 60, setenta: 70, oitenta: 80, noventa: 90 };
  const C = { cem: 100, cento: 100, duzentos: 200, trezentos: 300, quatrocentos: 400, quinhentos: 500, seiscentos: 600, setecentos: 700, oitocentos: 800, novecentos: 900 };
  const NOME = { TAM: ['tam', 'latam', 'tan', 'tao', 'latan'], GLO: ['gol', 'gou', 'goal', 'goll'], AZU: ['azul', 'azur'], KLM: ['klm', 'k l m'], BAW: ['speedbird', 'speed bird', 'british'], SAA: ['springbok', 'spring bok', 'south african'], JAT: ['rocksmart', 'rock smart', 'jetsmart', 'jet smart'], ITY: ['itarrow', 'it arrow', 'ita'], AFR: ['airfrans', 'air france', 'air franca'], RAM: ['royalair maroc', 'royal air maroc', 'royal'], TAP: ['air portugal', 'tap'], AEA: ['air europa', 'europa'], ARG: ['argentina', 'aerolineas'], BOV: ['boliviana'], AMX: ['aeromexico', 'aero mexico'], QTR: ['qatari', 'qatar', 'catar'], THY: ['turkish', 'turquish'], ETH: ['ethiopian', 'etiopian', 'etiopia'], LAN: ['lan chile', 'latam chile', 'lan'], LPE: ['lan peru', 'latam peru'], ARE: ['lan colombia', 'latam colombia'] };
  const nomes = al => [...new Set([...(NOME[al] || []), fold(AIRL[al][1]), ...(al === 'BOV' ? [] : [fold(AIRL[al][0])])])].sort((a, b) => b.length - a.length);
  const LET = { alfa: 'A', alpha: 'A', bravo: 'B', charlie: 'C', charli: 'C', delta: 'D', eco: 'E', echo: 'E', foxtrot: 'F', fox: 'F', golf: 'G', golfe: 'G', gol: 'G', hotel: 'H', india: 'I', juliet: 'J', juliett: 'J', julieta: 'J', kilo: 'K', quilo: 'K', lima: 'L', mike: 'M', maique: 'M', november: 'N', novembro: 'N', oscar: 'O', papa: 'P', quebec: 'Q', quebeque: 'Q', romeo: 'R', romeu: 'R', sierra: 'S', serra: 'S', tango: 'T', uniform: 'U', uniforme: 'U', victor: 'V', vitor: 'V', whisky: 'W', whiskey: 'W', uisque: 'W', yankee: 'Y', ianque: 'Y', zulu: 'Z' };
  const lev = (a, b) => { let p = Array.from({ length: b.length + 1 }, (_, i) => i); for (let i = 1; i <= a.length; i++) { const q = [i]; for (let j = 1; j <= b.length; j++) q[j] = Math.min(p[j] + 1, q[j - 1] + 1, p[j - 1] + (a[i - 1] !== b[j - 1])); p = q; } return p[b.length]; };

  /* texto falado → palavras simples, com os números em algarismos */
  function limpa(txt) {
    let s = fold(txt); while (/\d[.,]\d{3}\b/.test(s)) s = s.replace(/(\d)[.,](\d{3})\b/g, '$1$2');
    const w = s.replace(/(\d)([a-z])/g, '$1 $2').replace(/([a-z])(\d)/g, '$1 $2').replace(/[^a-z0-9]+/g, ' ').trim().split(' '), out = [];
    const dig = x => x !== undefined && /^\d+$/.test(x), num = x => x !== undefined && (dig(x) || x in U || x in T || x in Z || x in C);
    const sub = i => { // número abaixo de mil: [texto, próxima posição]
      if (dig(w[i])) return [w[i], i + 1]; if (w[i] in U) return [String(U[w[i]]), i + 1]; if (w[i] in T) return [String(T[w[i]]), i + 1];
      if (w[i] in Z) { const j = w[i + 1] === 'e' ? i + 2 : i + 1; return w[j] in U && U[w[j]] ? [String(Z[w[i]] + U[w[j]]), j + 1] : [String(Z[w[i]]), i + 1]; }
      const j = w[i + 1] === 'e' ? i + 2 : i + 1; if (w[j] in Z || w[j] in T || w[j] in U && w[i + 1] === 'e') { const [v, k] = sub(j); return [String(C[w[i]] + +v), k]; } return [String(C[w[i]]), i + 1];
    };
    for (let i = 0; i < w.length;) {
      if (!num(w[i]) && w[i] !== 'mil') { out.push(w[i++]); continue; }
      let r = ''; while (num(w[i]) || w[i] === 'mil') {
        if (w[i] === 'mil') { let v = (r && r.length < 4 ? +r : 1) * 1000; i++; const j = w[i] === 'e' ? i + 1 : i; if (num(w[j]) && (w[j] in C || dig(w[j]) && w[j].length === 3)) { const [q, k] = sub(j); v += +q; i = k; } r = String(v); break; }
        const [q, k] = sub(i); r += q; i = k;
      }
      out.push(r);
    }
    return out;
  }

  /* quem foi chamado */
  const PAR = /^(proa|prova|rumo|nivel|fl|altitude|velocidade|pista|para|ate|ils|vento|gr|mantenha|posicao|direto|reduza|aumente|suba|desca|graus|torre|qnh)$/;
  function chamada(w, fora) {
    const best = []; let falou = '';
    for (const a of S.ac) {
      if (a.st === 'in' || a.id === fora) continue; const base = S.pos[a.ctl] ? 2 : 0;
      for (const n of nomes(a.al)) {
        const p = n.split(' '); for (let i = 0; i + p.length <= w.length; i++) if (p.every((x, k) => w[i + k] === x)) {
          const j = i + p.length, v = w[j]; if (!/^\d+$/.test(v || '')) { best.push([5 + base, a, i, p.length, 1]); continue; } falou = falou || `${n} ${v}`; const u = String(a.num);
          const q = v === u ? 20 : +v === +u ? 19 : v.length > 1 && u.length > v.length && u.endsWith(v) ? 11 : u.length > 2 && lev(v, u) === 1 ? 9 : 0; if (q) best.push([q + base, a, i, p.length + 1]);
        }
      }
      w.forEach((v, i) => { if (v === String(a.num) && v.length > 1 && !PAR.test(w[i - 1] || '')) best.push([10 + base, a, i, 1]); });
    }
    best.sort((a, b) => b[0] - a[0]); const b = best[0]; if (!b || b[4] && falou) return falou ? { erro: `Não achei ${falou.toUpperCase()} na frequência.` } : {};
    const c = best.find(x => x[1] !== b[1] && x[0] === b[0]); if (c) return b[4] ? { erro: 'Mais de um avião com esse nome. Diga também o número.' } : { erro: `Pode ser ${b[1].cs} ou ${c[1].cs}. Repita a chamada.` };
    return { a: b[1], resto: [...w.slice(0, b[2]), '|', ...w.slice(b[2] + b[3])] };
  }

  /* rota de táxi pelas letras ditas */
  function letras(seg) {
    const out = [], w = seg.filter(x => x !== 'e'); for (let i = 0; i < w.length; i++) { const l = LET[w[i]] || (/^[a-z]$/.test(w[i]) ? w[i].toUpperCase() : /^(aa|bb|cc|dd|ff)$/.test(w[i]) ? w[i].toUpperCase() : ''); if (!l) { if (out.length && !/^\d$/.test(w[i])) break; if (out.length && D.refs.includes(out[out.length - 1] + w[i])) out[out.length - 1] += w[i]; continue; } if (out[out.length - 1] === l && D.refs.includes(l + l)) out[out.length - 1] = l + l; else out.push(l); }
    return out.filter(l => D.refs.includes(l));
  }
  function rota(a, L) {
    const via = []; let best = null; const len = nl => nl.reduce((s, n, i) => i ? s + hyp(D.nodes[n][0] - D.nodes[nl[i - 1]][0], D.nodes[n][1] - D.nodes[nl[i - 1]][1]) : 0, 0);
    for (const l of L) {
      const k = D.refs.indexOf(l), all = [...new Set(D.edges.filter(e => e[2] === k).flatMap(e => [e[0], e[1]]))], st = Math.max(1, Math.floor(all.length / 14)); let b = null;
      for (let i = 0; i < all.length; i += st) { const nl = planTaxi(a, [...via, all[i]]); if (!nl) continue; const v = viaNames(nl), c = len(nl) + v.filter(x => !L.includes(x)).length * 500 + (v.includes(l) ? 0 : 3000); if (!b || c < b[0]) b = [c, all[i], nl]; }
      if (!b) return null; via.push(b[1]); best = b[2];
    }
    return best;
  }

  const DIZ = { push: 'pushback', taxi: 'táxi', stop: 'manter posição', go: 'prosseguir', give: 'dar passagem', lineup: 'alinhar', takeoff: 'decolagem', cancel: 'cancelar decolagem', land: 'pouso', ga: 'arremetida', cross: 'cruzar pista', hdg: 'proa', alt: 'altitude', spd: 'velocidade', dct: 'voo direto', hold: 'espera', resume: 'reassumir navegação', viastar: 'descida via STAR', ils: 'ILS', noils: 'cancelar ILS', tower: 'contato com a Torre' };

  function entende(txt, sel) {
    let w = limpa(txt), alvo = null; const r = { txt, a: null, cmds: [], erro: '' }, ip = w.indexOf('passagem');
    if (ip >= 0) { const q = chamada(w.slice(ip + 1)); if (q.a) { alvo = q.a; w = w.slice(0, ip + 1); } }
    const q = chamada(w, alvo && alvo.id); if (q.erro) { r.erro = q.erro; return r; }
    r.a = q.a || S.ac.find(a => a.id === sel) || null; r.dito = !!q.a; if (q.a) w = q.resto; if (!r.a) { r.erro = 'Diga o nome e o número do voo, ou selecione um avião.'; return r; }
    const a = r.a, F = CFG[S.cfg]; let t = ' ' + w.join(' ') + ' '; const add = (i, n, o) => r.cmds.push([i, n, o]);
    const pega = (re, f) => { let m; while ((m = re.exec(t))) { const v = f(m); t = t.slice(0, m.index) + ' ' + '#'.repeat(Math.max(0, m[0].length - 2)) + ' ' + t.slice(m.index + Math.max(2, m[0].length)); if (v === false) break; } };
    const pista = s => { const m = /\b(10|28) (l|r|esquerda|direita|left|right)\b/.exec(s); return m ? m[1] + (/^(l|esquerda|left)$/.test(m[2]) ? 'L' : 'R') : ''; };
    pega(/ vento \d+( graus)?( (com|a|e))?( \d+)?( nos?)? /, () => {}); pega(/ (qnh|q n h|ajuste)( de)? \d+ /, () => {}); pega(/ (bom|boa) (pouso|voo|dia|tarde|noite|viagem) /, () => {});
    pega(/ cancel\w*( a| o)?( autorizacao)?( de| da)? decol\w* /, m => add(m.index, 'cancel')); pega(/ cancel\w*( a| o)?( autorizacao)?( de| da| do)? (aproximacao|ils|i l s) /, m => add(m.index, 'noils'));
    pega(/ (desc\w*|desca) (via|pela|na|conforme)( a)?( star| estar| chegada| carta)( \w+ \d a)? /, m => add(m.index, 'viastar'));
    pega(/ (reassum\w*|retom\w*|volt\w*)( a| para a| para)?( sua)?( navegacao| rota| star| chegada| saida)?( propria| normal)? /, m => add(m.index, 'resume')); pega(/ navegacao propria /, m => add(m.index, 'resume'));
    pega(/ (contat\w*|cham\w*|transfer\w*|fale|frequencia)( com| a| para| na| da)*( torre)( guarulhos)?( em| na)?( \d+)*( decimal \d+)? /, m => add(m.index, 'tower'));
    pega(/ (ils|i l s|els|yls|localizador|aproximacao)(( ils| i l s| pista| para| a| da| na| y| z| w| n| yankee| whisky| november)*( (10|28)( (l|r|esquerda|direita|left|right))?)?) /, m => add(m.index, 'ils', { rw: pista(m[0]) || F.arr }));
    pega(/ (?:(?:curva |curve |vire |gire )?(?:a |pela |para a )?(direita|esquerda) )?(?:na |para |voe |a )*(?:proa|prova|proua|rumo)(?: magnetica)?(?: de| para)? (\d{1,3})(?: graus)?(?: (?:a|pela) (direita|esquerda))? /, m => { const v = +m[2]; if (v > 360) return r.erro = `Proa ${v} não existe.`; const d = m[1] || m[3]; add(m.index, 'hdg', { v: v || 360, turn: d ? d === 'direita' ? 1 : -1 : undefined }); });
    pega(/ (?:curva|curve|vire|gire) (?:a |para a )?(direita|esquerda) (?:para |a )?(\d{2,3}) /, m => { if (+m[2] <= 360) add(m.index, 'hdg', { v: +m[2] || 360, turn: m[1] === 'direita' ? 1 : -1 }); });
    pega(/ velocidade (livre|a seu criterio|a criterio|normal|sem restricao) /, m => add(m.index, 'spd', { v: 0 }));
    const vel = m => { const v = +m[1]; if (v < 140 || v > 320) r.erro = `Velocidade ${v} fora do limite (140 a 320 nós).`; else add(m.index, 'spd', { v }); };
    pega(/ (?:reduz\w*|aument\w*|aceler\w*|velocidade|mantenha)(?: a| para| velocidade| de| ate| em)* (\d{2,3}) (?:nos?|kt|knots) /, vel); pega(/ (?:reduz\w*|aument\w*|aceler\w*|velocidade)(?: a| para| velocidade| de| ate| em)* (\d{2,3}) /, vel);
    pega(/ (?:(?:sub\w*|desc\w*|mantenha|altitude|nivel|fl)(?: e| para| ate| a| mantenha| altitude| de)*)((?: nivel| de| voo| fl| f l)*) (\d+)(?: pes)? /, m => { let v = +m[2]; if (v < 1000) v *= v < 30 ? 1000 : 100; if (v < 4000 || v > 41000) r.erro = `Altitude ${v} pés fora do limite.`; else add(m.index, 'alt', { v }); });
    pega(/ (?:direto|direta|diretamente)(?: a| ao| para| o| pra| fixo| posicao)* ((?:\S+ ){1,3})/, m => {
      const L = a.k === 'A' ? STARS[S.cfg][a.gate][1].map(z => z[0]).concat(APPR[F.arr].via.map(z => z[0]), 'ISIMU') : SIDS[S.cfg][a.gate][1], s = m[1].trim(), g = /(?:g ?r|golfe? rom\w+|gr) (\d+)/.exec(s); let f = '';
      if (g) f = L.find(x => x === 'GR' + g[1].padStart(3, '0')); else { const p = s.split(' '), c = [p[0], p.slice(0, 2).join(''), p.join('')]; let b = 9; for (const x of L) if (!/^GR/.test(x)) for (const y of c) { const d = lev(y, x.toLowerCase()); if (d < b && d <= 2) { b = d; f = x; } } }
      if (f) add(m.index, 'dct', { f }); else r.erro = `Não achei o fixo “${s}” na rota de ${a.cs}.`;
    });
    pega(/ (espere|entre em espera|faca espera|mantenha espera|orbit\w*)( sobre| em)?( \w+)? /, m => add(m.index, 'hold', { f: F.star }));
    pega(/ (push ?back|push|puxe|puch\w*|bush ?back|push ?bec\w*|pushbacks?)( e)?( acionamento)? /, m => add(m.index, 'push')); 
    pega(/ (de|da|dar|conceda|ceda)?( a)? ?passagem( ao?| para o?)? /, m => alvo ? add(m.index, 'give', { id: alvo.id }) : r.erro = 'Diga para qual avião ele deve dar passagem.');
    pega(/ alinh\w*( e)?( manten\w*)?( posicao)? /, m => add(m.index, 'lineup')); pega(/ (cruz\w*|atravess\w*)( a)?( pista)?( \d+)?( l| r| esquerda| direita)? /, m => add(m.index, 'cross'));
    pega(/ (manten\w*|segure)( a| sua)? posicao /, m => add(m.index, 'stop')); pega(/ (pare|aguarde)( ai| no local)? /, m => add(m.index, 'stop'));
    pega(/ arreme\w* /, m => add(m.index, 'ga')); pega(/ decol\w* /, m => { if (!r.cmds.some(c => c[1] === 'takeoff')) add(m.index, 'takeoff'); }); pega(/ pous\w* /, m => { if (!r.cmds.some(c => c[1] === 'land')) add(m.index, 'land'); });
    pega(/ (prossi\w*|continu\w*)( o)?( taxi)? /, m => add(m.index, 'go'));
    pega(/ (taxi\w*|taxe\w*|taxy)\b([^#]*)/, m => { const s = m[2], o = {}, e = /ponto de espera (\w+)/.exec(s) || /^\s*(?:para|ate|ao|a)(?: o)? (\w+)/.exec(s), h = e && (LET[e[1]] || e[1].toUpperCase()); if (h && a.k === 'D' && HP[a.rw][h]) o.hp = h; const v = / (?:via|pelas?|por) (.+)/.exec(s); if (v) o.letras = letras(v[1].trim().split(' ')); add(m.index, 'taxi', o); return false; });
    r.cmds = r.cmds.sort((x, y) => x[0] - y[0]).map(([, n, o]) => ({ n, o })); if (!r.cmds.length && !r.erro) r.erro = 'Não entendi a instrução.'; return r;
  }
  const nota = r => (r.erro ? 0 : 4) + (r.dito ? 3 : 0) + Math.min(3, r.cmds.length) * 2;
  return { entende, limpa, rota, DIZ, melhor: (l, sel) => l.map(t => entende(t, sel)).reduce((a, b) => nota(b) > nota(a) ? b : a) };
})();
