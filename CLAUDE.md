# Controle Guarulhos

Simulador de controle de tráfego aéreo (SBGR). HTML e JavaScript puros, sem compilação. Responder em português do Brasil.

- `index.html`: página e estilos. `ui.js`: desenho, fitas, comandos e toque. `sim.js`: motor da simulação, sem acesso à página. `voz.js`: transforma a fala em instruções (a parte do microfone fica em `ui.js`). `ouvido.js`: reconhecedor embutido (iPhone e navegadores sem voz), com a biblioteca Vosk e o modelo em português em `voz/` (Apache 2.0); a lista de frases que ele espera sai de `gramatica()` em `voz.js`. `data.js`: gerado por `tools/build_data.py`, não editar à mão.
- Testes: `node tools/voz.js` (frases faladas), `node tools/rotas.js` (rotas de táxi) e `node tools/bot.js '{"g":1,"t":1}' 10 8` (robô joga; posições g, t, a; pista 10 ou 28; hora).
- Ao mudar qualquer `.js`, aumentar o `?v=` dos scripts e a “Versão” no fim da ajuda em `index.html`, senão o iPhone usa os arquivos antigos.
- Tudo que entra na `main` vai ao ar em https://maiconfhx.github.io/controle-guarulhos/ em cerca de um minuto.
- Precisa funcionar no computador e no celular (390 px, toque). O solo usa visual escuro e ícones simples, sem luzes piscando.
- Não copiar desenhos de cartas do Navigraph/Jeppesen.
