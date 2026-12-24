/* Voz: transforma a fala reconhecida em instruções. Não acessa a página. */
const VOZ = (() => {
  const fold = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const U = { zero: 0, um: 1, uma: 1, uno: 1, hum: 1, huno: 1, unu: 1, dois: 2, duas: 2, tres: 3, treis: 3, quatro: 4, cinco: 5, sinco: 5, seis: 6, meia: 6, sete: 7, oito: 8, nove: 9 };
  /* palavras que o reconhecedor troca por algarismos; só valem ao lado de outro número */
  const QUASE = { no: 1, nu: 1, ono: 1, juno: 1, unno: 1, unos: 1, quarto: 4, meio: 6, meias: 6, media: 6, maia: 6, ameia: 6, set: 7, oitu: 8, novo: 9, nova: 9, nobre: 9 };
  const T = { dez: 10, onze: 11, doze: 12, treze: 13, quatorze: 14, catorze: 14, quinze: 15, dezesseis: 16, dezessete: 17, dezoito: 18, dezenove: 19 };
  const Z = { vinte: 20, trinta: 30, quarenta: 40, cinquenta: 50, sessenta: 60, setenta: 70, oitenta: 80, noventa: 90 };
  const C = { cem: 100, cento: 100, duzentos: 200, trezentos: 300, quatrocentos: 400, quinhentos: 500, seiscentos: 600, setecentos: 700, oitocentos: 800, novecentos: 900 };
  const NOME = { TAM: ['tam', 'latam', 'tan', 'tao', 'latan'], GLO: ['gol', 'gou', 'goal', 'goll'], AZU: ['azul', 'azur'], KLM: ['klm', 'k l m'], BAW: ['speedbird', 'speed bird', 'british'], SAA: ['springbok', 'spring bok', 'south african'], JAT: ['rocksmart', 'rock smart', 'jetsmart', 'jet smart'], ITY: ['itarrow', 'it arrow', 'ita'], AFR: ['airfrans', 'air france', 'air franca'], RAM: ['royalair maroc', 'royal air maroc', 'royal'], TAP: ['air portugal', 'tap'], AEA: ['air europa', 'europa'], ARG: ['argentina', 'aerolineas'], BOV: ['boliviana'], AMX: ['aeromexico', 'aero mexico'], QTR: ['qatari', 'qatar', 'catar'], THY: ['turkish', 'turquish'], ETH: ['ethiopian', 'etiopian', 'etiopia'], LAN: ['lan chile', 'latam chile', 'lan'], LPE: ['lan peru', 'latam peru'], ARE: ['lan colombia', 'latam colombia'] };
  const PARECE = { GLO: ['go', 'gols', 'gola', 'gole', 'col', 'vou', 'bol', 'golpe'], TAM: ['tem', 'dan', 'dam', 'tampa', 'entao', 'ta'], AZU: ['azuis', 'a sul', 'asul', 'azu'] }; // só valem seguidos do número
  const nomes = al => [...new Set([...(NOME[al] || []), fold(AIRL[al][1]), ...(al === 'BOV' ? [] : [fold(AIRL[al][0])])])].sort((a, b) => b.length - a.length);
  const LET = { alfa: 'A', alpha: 'A', alfha: 'A', bravo: 'B', charlie: 'C', charli: 'C', charly: 'C', charles: 'C', delta: 'D', eco: 'E', echo: 'E', foxtrot: 'F', fox: 'F', golf: 'G', golfe: 'G', gol: 'G', hotel: 'H', india: 'I', juliet: 'J', juliett: 'J', julieta: 'J', juliete: 'J', julia: 'J', kilo: 'K', quilo: 'K', lima: 'L', mike: 'M', maique: 'M', november: 'N', novembro: 'N', oscar: 'O', papa: 'P', quebec: 'Q', quebeque: 'Q', quebeck: 'Q', romeo: 'R', romeu: 'R', sierra: 'S', serra: 'S', tango: 'T', uniform: 'U', uniforme: 'U', victor: 'V', vitor: 'V', whisky: 'W', whiskey: 'W', uisque: 'W', uisqui: 'W', yankee: 'Y', ianque: 'Y', ianqui: 'Y', yanque: 'Y', yankees: 'Y', zulu: 'Z' };
  const lev = (a, b) => { let p = Array.from({ length: b.length + 1 }, (_, i) => i); for (let i = 1; i <= a.length; i++) { const q = [i]; for (let j = 1; j <= b.length; j++) q[j] = Math.min(p[j] + 1, q[j - 1] + 1, p[j - 1] + (a[i - 1] !== b[j - 1])); p = q; } return p[b.length]; };

  const INI = new Set([...Object.keys(AIRL).flatMap(al => nomes(al)).map(n => n.split(' ').pop()), 'proa', 'prova', 'nivel', 'pista', 'para', 'velocidade']);

  /* texto falado → palavras simples, com os números em algarismos */
  function limpa(txt) {
    let s = fold(txt); while (/\d[.,]\d{3}\b/.test(s)) s = s.replace(/(\d)[.,](\d{3})\b/g, '$1$2');
    s = s.replace(/(\d)[.,]00\b/g, '$1').replace(/½/g, ' meia').replace(/\be meia\b/g, 'meia');
    const w = s.replace(/(\d)([a-z])/g, '$1 $2').replace(/([a-z])(\d)/g, '$1 $2').replace(/[^a-z0-9]+/g, ' ').trim().split(' '), out = [];
    const dig = x => x !== undefined && /^\d+$/.test(x), num = x => x !== undefined && (dig(x) || x in U || x in T || x in Z || x in C);
    w.forEach((x, i) => { // "gol no no cinco meia" → uno uno cinco meia
      if (!(x in QUASE) || !(num(w[i - 1]) || INI.has(w[i - 1]))) return; let j = i + 1; while (w[j] in QUASE) j++;
      if (num(w[j]) || num(w[i - 1]) && !/^(no|nova|novo|media)$/.test(x)) w[i] = String(QUASE[x]);
    });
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
    return out.map((x, i) => /^(prova|proua|broa|croa|coroa|popa|proas)$/.test(x) && /^\d/.test(out[i + 1] || '') ? 'proa' : x);
  }

  const dentro = (v, u) => { let i = 0; for (const c of u) if (c === v[i]) i++; return i === v.length; };

  /* quem foi chamado */
  const PAR = /^(proa|prova|rumo|nivel|fl|altitude|velocidade|pista|para|ate|ils|vento|gr|mantenha|posicao|direto|reduza|aumente|suba|desca|graus|torre|qnh)$/;
  function chamada(w, fora) {
    const best = []; let falou = '';
    for (const a of S.ac) {
      if (a.st === 'in' || a.id === fora) continue; const base = S.pos[a.ctl] ? 2 : 0;
      const fraco = PARECE[a.al] || []; for (const n of [...nomes(a.al), ...fraco]) {
        const p = n.split(' '); for (let i = 0; i + p.length <= w.length; i++) if (p.every((x, k) => w[i + k] === x)) {
          const j = i + p.length, v = w[j]; if (!/^\d+$/.test(v || '')) { if (!fraco.includes(n)) best.push([5 + base, a, i, p.length, 1]); continue; } if (!fraco.includes(n)) falou = falou || `${n} ${v}`; const u = String(a.num);
          const q = v === u ? 20 : +v === +u ? 19 : v.length > 1 && u.length > v.length && u.endsWith(v) ? 11 : u.length > 2 && lev(v, u) === 1 ? 9 : v.length > 1 && u.length - v.length === 2 && u[0] === v[0] && dentro(v, u) ? 7 : 0; if (q) best.push([q + base, a, i, p.length + 1]);
        }
      }
      w.forEach((v, i) => { if (v === String(a.num) && v.length > 1 && !PAR.test(w[i - 1] || '')) best.push([10 + base, a, i, 1]); 
        else if (i === 0 && /^\d{3,}$/.test(v)) { const u = String(a.num), q = u.length > v.length && u.endsWith(v) ? 8 : lev(v, u) === 1 ? 6 : 0; if (q) best.push([q + base, a, i, 1]); } }); // sem a companhia, no começo da frase
    }
    best.sort((a, b) => b[0] - a[0]); const b = best[0]; if (!b || b[4] && falou) return falou ? { erro: `Não achei ${falou.toUpperCase()} na frequência.` } : {};
    const c = best.find(x => x[1] !== b[1] && x[0] === b[0]); if (c) return b[4] ? { erro: 'Mais de um avião com esse nome. Diga também o número.' } : { erro: `Pode ser ${b[1].cs} ou ${c[1].cs}. Repita a chamada.` };
    return { a: b[1], certo: b[0] >= 19 && !b[4], resto: [...w.slice(0, b[2]), '|', ...w.slice(b[2] + b[3])] };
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
    r.a = q.a || S.ac.find(a => a.id === sel) || null; r.dito = !!q.a; r.certo = !!q.certo; if (q.a) w = q.resto; if (!r.a) { r.erro = 'Diga o nome e o número do voo, ou selecione um avião.'; return r; }
    const a = r.a, F = CFG[S.cfg]; let t = ' ' + w.join(' ') + ' '; const add = (i, n, o) => r.cmds.push([i, n, o]);
    const pega = (re, f) => { let m; while ((m = re.exec(t))) { const v = f(m); t = t.slice(0, m.index) + ' ' + '#'.repeat(Math.max(0, m[0].length - 2)) + ' ' + t.slice(m.index + Math.max(2, m[0].length)); if (v === false) break; } };
    const pista = s => { const m = /\b(10|28) (l|r|esquerda|direita|left|right)\b/.exec(s); return m ? m[1] + (/^(l|esquerda|left)$/.test(m[2]) ? 'L' : 'R') : ''; };
    pega(/ vento \d+( graus)?( (com|a|e))?( \d+)?( nos?)? /, () => {}); pega(/ (qnh|q n h|ajuste)( de)? \d+ /, () => {}); pega(/ (bom|boa) (pouso|voo|dia|tarde|noite|viagem) /, () => {});
    pega(/ cancel\w*( a| o)?( autorizacao)?( de| da)? decol\w* /, m => add(m.index, 'cancel')); pega(/ cancel\w*( a| o)?( autorizacao)?( de| da| do)? (aproximacao|ils|i l s) /, m => add(m.index, 'noils'));
    pega(/ (desc\w*|desca) (via|pela|na|conforme)( a)?( star| estar| chegada| carta)( \w+ \d a)? /, m => add(m.index, 'viastar'));
    pega(/ (reassum\w*|retom\w*|volt\w*)( a| para a| para)?( sua)?( navegacao| rota| star| chegada| saida)?( propria| normal)? /, m => add(m.index, 'resume')); pega(/ navegacao propria /, m => add(m.index, 'resume'));
    pega(/ (contat\w*|cham\w*|transfer\w*|fale|frequencia)( com| a| para| na| da)*( torre)( guarulhos)?( em| na)?( \d+)*( decimal \d+)? /, m => add(m.index, 'tower'));
    pega(/ (ils|i l s|els|yls|eles|iles|ilse|ilhas|hls|localizador|aproximacao)(( ils| i l s| pista| para| a| da| na| y| z| w| n| yankee| whisky| november)*( (10|28)( (l|r|esquerda|direita|left|right))?)?) /, m => add(m.index, 'ils', { rw: pista(m[0]) || F.arr }));
    pega(/ (?:(?:curva |curve |vire |gire )?(?:a |pela |para a )?(direita|esquerda) )?(?:na |para |voe |a )*(?:proa|prova|proua|rumo)(?: magnetica)?(?: de| para)? (\d{1,3})(?: graus)?(?: (?:a|pela) (direita|esquerda))? /, m => { const v = +m[2]; if (/^0+$/.test(m[2]) && m[2].length < 3) return r.erro = 'Não entendi a proa. Diga os três algarismos.'; if (v > 360) return r.erro = `Proa ${v} não existe.`; const d = m[1] || m[3]; add(m.index, 'hdg', { v: v || 360, turn: d ? d === 'direita' ? 1 : -1 : undefined }); });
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
    pega(/ (push ?back|push|puxe|puch\w*|bush ?back|push ?b[ae]\w*|push pack|bush|pushbacks?)( e)?( acionamento)? /, m => add(m.index, 'push')); 
    pega(/ (de|da|dar|conceda|ceda)?( a)? ?passagem( ao?| para o?)? /, m => alvo ? add(m.index, 'give', { id: alvo.id }) : r.erro = 'Diga para qual avião ele deve dar passagem.');
    pega(/ alinh\w*( e)?( manten\w*)?( posicao)? /, m => add(m.index, 'lineup')); pega(/ (cruz\w*|atravess\w*)( a)?( pista)?( \d+)?( l| r| esquerda| direita)? /, m => add(m.index, 'cross'));
    pega(/ (manten\w*|segure)( a| sua)? posicao /, m => add(m.index, 'stop')); pega(/ (pare|aguarde)( ai| no local)? /, m => add(m.index, 'stop'));
    pega(/ arreme\w* /, m => add(m.index, 'ga')); pega(/ decol\w* /, m => { if (!r.cmds.some(c => c[1] === 'takeoff')) add(m.index, 'takeoff'); }); pega(/ pous\w* /, m => { if (!r.cmds.some(c => c[1] === 'land')) add(m.index, 'land'); });
    pega(/ (prossi\w*|continu\w*)( o)?( taxi)? /, m => add(m.index, 'go'));
    pega(/ (taxi\w*|taxe\w*|taxy)\b([^#]*)/, m => { const s = m[2], o = {}, e = /ponto de espera (\w+)/.exec(s) || /^\s*(?:para|ate|ao|a)(?: o)? (\w+)/.exec(s), h = e && (LET[e[1]] || e[1].toUpperCase()); if (h && a.k === 'D' && HP[a.rw][h]) o.hp = h; const v = / (?:via|pelas?|por) (.+)/.exec(s); if (v) o.letras = letras(v[1].trim().split(' ')); add(m.index, 'taxi', o); return false; });
    r.cmds = r.cmds.sort((x, y) => x[0] - y[0]).map(([, n, o]) => ({ n, o })); if (!r.cmds.length && !r.erro) r.erro = 'Não entendi a instrução.'; return r;
  }
  const nota = r => (r.erro ? 0 : 4) + (r.dito ? 3 : 0) + (r.certo ? 1 : 0) + Math.min(3, r.cmds.length) * 2;
  /* ---------- gramática do reconhecedor embutido ----------
     Ele só conhece as palavras do próprio modelo; as que faltam entram por um som parecido e voltam ao normal em traduz(). */
  const SOM = [['a bianca', 'avianca'], ['es cai', 'sky'], ['rock esmalte', 'rocksmart'], ['espírito bird', 'speedbird'], ['cá ele eme', 'klm'], ['ar canadá', 'air canada'], ['aero méxico', 'aeromexico'], ['ar france', 'air france'], ['ar china', 'air china'], ['ar portugal', 'air portugal'], ['suíça', 'swiss'], ['emirados', 'emirates'], ['etíope', 'ethiopian'], ['royal marrocos', 'royal air maroc'], ['ara jato', 'arajet'], ['turco', 'turkish'], ['américa', 'american'], ['paraguai', 'paraguaya'], ['ita', 'itarrow'],
    ['puxe beque', 'pushback'], ['puxa beque', 'pushback'], ['pus beque', 'pushback'], ['puxe baque', 'pushback'], ['puxa baque', 'pushback'], ['pus baque', 'pushback'], ['i ele esse', 'ils'], ['a remeta', 'arremeta'], ['arremeter', 'arremeta'], ['com tate', 'contate'], ['contacte', 'contate'], ['contacta', 'contate'], ['fox trote', 'foxtrot'], ['lume', 'lomen'], ['lo men', 'lomen'], ['san pa', 'sanpa'], ['a seta', 'aseta'], ['oro nu', 'oronu'], ['ni bru', 'nibru']];
  const traduz = t => { t = ' ' + t.replace(/\[unk\]/g, ' ').replace(/\s+/g, ' ').trim() + ' '; for (const [a, b] of SOM) t = t.split(` ${a} `).join(` ${b} `); return t.trim(); };
  const DIG = ['zero', 'uno', 'dois', 'três', 'quatro', 'cinco', 'meia', 'sete', 'oito', 'nove'], fala = n => [...String(n)].map(d => DIG[d]).join(' ');
  const CHAMA = { TAM: ['tam', 'latam'], GLO: ['gol'], AZU: ['azul'], CMP: ['copa'], ARG: ['argentina'], BOV: ['boliviana'], DAL: ['delta'], UAL: ['united'], DLH: ['lufthansa'], IBE: ['iberia'], AEA: ['europa'], BAW: ['british'], QTR: ['qatar', 'catar'], THY: ['turquia'], LAN: ['lan chile'], LPE: ['lan peru'], ARE: ['lan colômbia'], SAA: ['springbok'] };
  const NOAR = ['proa', 'curva', 'desça', 'suba', 'reduza', 'autorizado', 'reassuma', 'mantenha'], CHAO = ['autorizado', 'táxi', 'cruze a pista', 'prossiga o táxi', 'mantenha posição', 'alinhe e mantenha'];
  function gramatica() {
    const g = new Set(), voos = [], P = l => l.forEach(x => g.add(x)), dir = ['direita', 'esquerda'], pis = ['pista uno zero', 'pista dois oito', 'uno zero', 'dois oito'], cur = S.cfg === '10' || S.cfg === 10 ? 'uno zero' : 'dois oito';
    for (const a of S.ac) {
      if (a.st === 'in') continue; const n = String(a.num), num = [fala(n)]; if (n.length === 4) num.push(fala(n).replace('uno uno', 'onze'));
      const nomesG = [...(CHAMA[a.al] || []), ...SOM.filter(([, b]) => nomes(a.al).includes(b)).map(([x]) => x)], freq = S.pos[a.ctl];
      for (const x of nomesG) for (const y of num) { g.add(`${x} ${y}`); if (freq) voos.push(`${x} ${y}`); if (freq) for (const i of a.st === 'air' ? NOAR : CHAO) voos.push(`${x} ${y} ${i}`); }
    }
    for (const a of DIG) for (const b of DIG) g.add(`${a} ${b}`);
    for (const p of pis) for (const d of dir) g.add(`${p} ${d}`);
    for (let h = 10; h <= 360; h += 10) { const x = `proa ${fala(String(h).padStart(3, '0'))}`; voos.push(x); g.add(`direita ${x}`); g.add(`esquerda ${x}`); }
    for (const v of [160, 170, 180, 190, 200, 210, 220, 230, 250, 290]) P([`velocidade ${fala(v)}`, `para ${fala(v)} nós`]);
    P(['um dois três quatro', 'cinco seis sete', 'proa zero', 'proa uno', 'proa dois', 'proa três', 'nível uno', 'nível dois', 'nível zero', 'graus']);
    for (const d of dir) P([`curva à ${d} proa`, `curva a ${d} proa`, `vire à ${d}`, `pela ${d}`]);
    for (const x of ['quatro', 'cinco', 'seis', 'meia', 'sete', 'oito', 'nove', 'dez', 'onze', 'doze', 'treze']) P([`desça para ${x} mil pés`, `${x} mil pés`, `suba para ${x} mil pés`, `mantenha ${x} mil pés`]);
    P(['desça para o nível', 'desça para nível', 'suba para o nível', 'suba para nível', 'desça e mantenha', 'suba e mantenha', 'mil e quinhentos pés', 'reduza para', 'reduza velocidade', 'reduza a velocidade para', 'aumente velocidade', 'aumente para', 'velocidade', 'velocidade livre', 'mantenha velocidade', 'zero nós', 'autorizado decolagem', 'autorizada decolagem', 'autorizado a decolar', 'livre decolagem', 'autorizado pouso', 'autorizado o pouso', 'livre pouso', 'alinhe e mantenha', 'alinhar e manter', `autorizado decolagem pista ${cur}`, `autorizado pouso pista ${cur}`, `alinhe e mantenha pista ${cur}`, 'cancele a decolagem', 'cancele decolagem', 'mantenha posição', 'mantenha a posição', 'cruze a pista', 'cruze pista', 'prossiga', 'prossiga o táxi', 'autorizado táxi', 'autorizado o táxi', 'táxi para', 'táxi via', 'táxi ao ponto de espera', 'táxi até o ponto de espera', 'ponto de espera', 'dê passagem ao', 'dê passagem para o',
      'autorizado acionamento', 'e acionamento', 'arremeta', 'a remeta', 'arremeter', 'contato torre', 'contato com a torre', 'chame a torre', 'contacte a torre', 'com tate a torre', 'com tate torre', 'transferir para a torre', 'bom pouso', 'bom voo', 'bom dia', 'boa tarde', 'boa noite', 'autorizado aproximação', 'autorizada aproximação', 'autorizado i ele esse', 'autorizado aproximação i ele esse', 'i ele esse pista', 'aproximação pista', 'cancele a aproximação', 'cancele aproximação', 'reassuma a navegação', 'reassuma navegação', 'desça via chegada', 'desça via star', 'desça via estar', 'voe direto', 'direto para', 'direto golfe romeu', 'golfe romeu dois', 'golfe romeu zero', 'golfe romeu três', 'espere sobre', 'vento', 'nós', '[unk]']);
    for (const b of ['puxe beque', 'puxa beque', 'pus beque', 'puxe baque', 'puxa baque', 'pus baque']) P([b, `autorizado ${b}`, `autorizado ${b} e acionamento`]);
    for (const l of ['alfa', 'bravo', 'charlie', 'delta', 'eco', 'fox trote', 'golfe', 'golf', 'hotel', 'índia', 'julieta', 'quilo', 'lima', 'mike', 'novembro', 'oscar', 'papa', 'quebec', 'romeu', 'sierra', 'tango', 'uniforme', 'victor', 'uísque', 'ianque', 'zulu']) P([l, `via ${l}`, `ponto de espera ${l}`]);
    const fix = new Set(S.ac.filter(a => a.st === 'air').flatMap(a => a.k === 'A' ? STARS[S.cfg][a.gate][1].map(z => z[0]).concat(APPR[CFG[S.cfg].arr].via.map(z => z[0])) : SIDS[S.cfg][a.gate][1])); for (const [x, y] of SOM) if (fix.has(y.toUpperCase())) P([`direto ${x}`, `direto para ${x}`]);
    return [...g, ...voos, ...voos, ...voos];
  }

  /* "cinco meia" às vezes chega como hora ou fração: 5:30, 5h30, 5 1/2 */
  const variantes = t => { const v = t.replace(/(\d)\s*(?::|h)\s*30\b/gi, '$1 6').replace(/(\d) 1\/2(?!\d)/g, '$1 6'); return v === t ? [t] : [t, v]; };
  return { entende, limpa, gramatica, traduz, rota, DIZ, melhor: (l, sel) => l.flatMap(variantes).map(t => entende(t, sel)).reduce((a, b) => nota(b) > nota(a) ? b : a) };
})();
