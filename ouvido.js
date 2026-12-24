/* Ouvido: reconhecedor de voz embutido (Vosk), usado no iPhone e onde o navegador não tem um.
   O microfone fica aberto entre as falas, porque é ao religar que o iPhone falha. O áudio não sai do aparelho. */
const OUVIDO = (() => {
  let modelo = null, carga = null, ctx = null, fluxo = null, no = null, fonte = null, ultimo = 0, antes = [], destino = null, abrindo = null;
  const script = src => new Promise((ok, ruim) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => ruim(Error('download')); document.head.append(s); });
  function carrega() { // baixa uma vez; o modelo fica guardado no navegador
    return carga = carga || (async () => {
      if (!window.Vosk) await script('voz/vosk.js');
      const m = new Vosk.Model(new URL('voz/modelo-pt.tar.gz', location.href).href, -1);
      await new Promise((ok, ruim) => { m.on('load', r => r.result ? ok() : ruim(Error('modelo'))); m.on('error', r => ruim(Error('modelo: ' + r.error))); });
      modelo = m;
    })().catch(e => { carga = null; throw e; });
  }
  const vivo = () => { const t = fluxo && fluxo.getAudioTracks()[0]; return !!(t && t.readyState === 'live' && !t.muted && ctx && ctx.state === 'running'); };
  function fecha() { try { no && no.disconnect(); fonte && fonte.disconnect(); fluxo && fluxo.getTracks().forEach(t => t.stop()); ctx && ctx.close(); } catch { /* já fechado */ } ctx = fluxo = no = fonte = null; antes = []; }
  async function monta() {
    fecha(); const c = ctx = new (window.AudioContext || window.webkitAudioContext)(); c.resume(); // ainda dentro do toque
    const f = await navigator.mediaDevices.getUserMedia({ video: false, audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
    if (ctx !== c) { f.getTracks().forEach(t => t.stop()); throw Error('fechado'); } fluxo = f;
    if (c.state !== 'running') await Promise.race([c.resume(), new Promise(ok => setTimeout(ok, 1500))]);
    fonte = c.createMediaStreamSource(f); no = c.createScriptProcessor(4096, 1, 1);
    no.onaudioprocess = e => { const d = new Float32Array(e.inputBuffer.getChannelData(0)); ultimo = performance.now(); if (destino) destino(d); else { antes.push(d); while (antes.length > Math.ceil(c.sampleRate * .5 / 4096)) antes.shift(); } };
    fonte.connect(no); no.connect(c.destination); ultimo = performance.now();
  }
  function abre() { // chamar dentro do toque
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) return Promise.reject(Error('sem microfone'));
    if (ctx && ctx.state !== 'running' && fluxo) ctx.resume(); if (vivo() && performance.now() - ultimo < 1000) return Promise.resolve();
    return abrindo = abrindo || monta().finally(() => { abrindo = null; });
  }
  /* começa a ouvir; devolve { termina, larga } */
  function ouve(frases, { parcial, trecho, fim, mudo }) {
    const taxa = ctx.sampleRate, r = new modelo.KaldiRecognizer(taxa, JSON.stringify(frases)); let textos = [], env = 0, rec = 0, acabou = false, morto = false;
    const encerra = () => { if (morto) return; morto = true; clearInterval(vig); try { r.remove(); } catch { /* já saiu */ } fim(textos.join(' ')); };
    const conta = () => { if (++rec >= env && acabou) encerra(); }, manda = d => { env++; r.acceptWaveformFloat(d, taxa); };
    r.on('result', m => { if (morto) return; if (m.result.text) { textos.push(m.result.text); trecho(textos.join(' ')); } conta(); });
    r.on('partialresult', m => { if (morto) return; const p = m.result.partial; if (p) parcial([...textos, p].join(' ')); conta(); });
    manda(new Float32Array(Math.round(taxa * .3))); antes.forEach(manda); antes = []; destino = manda; ultimo = performance.now();
    const vig = setInterval(() => { if (!acabou && performance.now() - ultimo > 1500) { larga(); mudo(); } }, 300);
    const larga = () => { if (morto) return; morto = true; destino = null; clearInterval(vig); try { r.remove(); } catch { /* já saiu */ } };
    return { larga, termina() { if (acabou || morto) return; acabou = true; destino = null; manda(new Float32Array(Math.round(taxa * .5))); env++; r.retrieveFinalResult(); setTimeout(encerra, 6000); } };
  }
  return { carrega, abre, ouve, fecha, get pronto() { return !!modelo; } };
})();
