#!/usr/bin/env node
/*
 * java-uml <pasta> [opções]
 * Lê todos os .java da pasta (e subpastas) e grava na própria pasta:
 *   diagrama-uml.mmd  código Mermaid
 *   diagrama-uml.png  imagem do diagrama
 *   diagrama-uml.drawio  diagrama editável (draw.io / diagrams.net)
 *
 * Opções:
 *   --construtores     mostra construtores (padrão: oculto)
 *   --sem-getters      oculta getters/setters
 *   --sem-dependencias oculta dependências (..>)
 *   --sem-metodos      oculta métodos
 *   --sem-atributos    oculta atributos
 *   --sem-cor          tudo branco com linhas pretas (padrão: colorido)
 *   --todas-dependencias  mostra também dependências redundantes (A..>T quando A..>B e B guarda T)
 *   --com-testes       inclui classes de teste (Teste, *Test...) — padrão: ignora
 *   --til              mostra ~ (visibilidade de pacote da UML) em vez de -/+
 *   --java             atributos no formato "Tipo nome" (padrão: "nome: Tipo")
 *   --lado             diagrama da esquerda para a direita
 *   --so-mmd           não gera o PNG
 *   --nome <arquivo>   nome base dos arquivos (padrão: diagrama-uml)
 */
'use strict';

const fs = require('fs');
const path = require('path');
const J = require(path.join(__dirname, '..', 'parser.js'));
const { toDrawio } = require(path.join(__dirname, 'drawio.js'));

const IGNORE_DIRS = new Set(['out', 'build', 'target', 'bin', '.idea', '.git', 'node_modules', '.gradle']);

const REL_NAMES = {
  inheritance: 'Herança', realization: 'Realização', composition: 'Composição',
  aggregation: 'Agregação', association: 'Associação', dependency: 'Dependência',
};

function parseArgs(argv) {
  const a = { theme: null, dir: null, opts: { showCtors: false }, png: true, name: 'diagrama-uml' };
  for (let i = 0; i < argv.length; i++) {
    const x = argv[i];
    if (x === '--construtores') a.opts.showCtors = true;
    else if (x === '--sem-getters') a.opts.showAccessors = false;
    else if (x === '--sem-dependencias') { a.opts.showDependencies = false; a.noDeps = true; }
    else if (x === '--sem-metodos') a.opts.showMethods = false;
    else if (x === '--sem-atributos') a.opts.showFields = false;
    else if (x === '--java') a.opts.style = 'java';
    else if (x === '--sem-cor') a.theme = 'redux';
    else if (x === '--todas-dependencias') a.opts.allDependencies = true;
    else if (x === '--com-testes') a.includeTests = true;
    else if (x === '--til') a.opts.packageVisibility = true;
    else if (x === '--lado') a.opts.direction = 'LR';
    else if (x === '--so-mmd') a.png = false;
    else if (x === '--nome') a.name = argv[++i];
    else if (!a.dir) a.dir = x;
  }
  return a;
}

function collect(dir, out) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) { if (!IGNORE_DIRS.has(e.name)) collect(p, out); }
    else if (e.name.endsWith('.java')) out.push({ name: e.name, path: p, content: fs.readFileSync(p, 'utf8') });
  }
  return out;
}

function findBrowser() {
  const env = process.env.JAVA_UML_BROWSER;
  const candidates = [
    env,
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
    path.join(process.env.LOCALAPPDATA || '', 'Google\\Chrome\\Application\\chrome.exe'),
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser',
  ];
  return candidates.find((c) => c && fs.existsSync(c));
}

// Desenha o PNG com o Chrome/Edge instalado, falando direto o protocolo DevTools
// (Node 22+ tem WebSocket embutido: nenhuma dependência externa).
async function renderPng(code, outFile, theme) {
  if (typeof WebSocket === 'undefined') throw new Error(`Node ${process.version} é antigo demais: instale o Node 22 ou mais novo (nodejs.org).`);
  const { spawn } = require('child_process');
  const os = require('os');
  const executablePath = findBrowser();
  if (!executablePath) throw new Error('Chrome/Edge não encontrado. Defina JAVA_UML_BROWSER com o caminho do navegador.');

  const server = await startServer();
  let geometry = {};
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'java-uml-'));
  const proc = spawn(executablePath, [
    '--headless=new', '--remote-debugging-port=0', `--user-data-dir=${profile}`,
    '--no-first-run', '--no-default-browser-check', '--disable-extensions', '--disable-gpu',
    '--hide-scrollbars', 'about:blank',
  ], { stdio: 'ignore' });

  let ws;
  try {
    // porta escolhida pelo navegador
    const portFile = path.join(profile, 'DevToolsActivePort');
    let port;
    for (let i = 0; i < 150 && !port; i++) {
      if (fs.existsSync(portFile)) port = parseInt(fs.readFileSync(portFile, 'utf8').split('\n')[0], 10);
      if (!port) await sleep(100);
    }
    if (!port) throw new Error('o navegador não abriu a porta de depuração');
    let target;
    for (let i = 0; i < 50 && !target; i++) {
      try {
        const list = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
        target = list.find((t) => t.type === 'page');
      } catch { /* ainda subindo */ }
      if (!target) await sleep(100);
    }
    if (!target) throw new Error('nenhuma aba disponível no navegador');

    ws = new WebSocket(target.webSocketDebuggerUrl);
    await new Promise((res, rej) => { ws.onopen = res; ws.onerror = () => rej(new Error('falha ao conectar no navegador')); });
    let seq = 0;
    const pending = new Map();
    ws.onmessage = (ev) => {
      const msg = JSON.parse(ev.data);
      if (msg.id && pending.has(msg.id)) {
        const { res, rej } = pending.get(msg.id);
        pending.delete(msg.id);
        if (msg.error) rej(new Error(msg.error.message)); else res(msg.result);
      }
    };
    const send = (method, params = {}) => new Promise((res, rej) => {
      const id = ++seq;
      pending.set(id, { res, rej });
      ws.send(JSON.stringify({ id, method, params }));
    });
    const evaluate = async (expression) => {
      const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
      if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
      return r.result.value;
    };

    await send('Emulation.setDeviceMetricsOverride', { width: 1600, height: 1200, deviceScaleFactor: 2, mobile: false });
    // página servida localmente (o ELK é um módulo ES e precisa de http)
    await send('Page.navigate', { url: `http://127.0.0.1:${server.port}/render.html` });
    let ready = false;
    for (let i = 0; i < 100 && !ready; i++) {
      try { ready = await evaluate('window.__ready === true'); } catch { /* carregando */ }
      if (!ready) await sleep(100);
    }
    if (!ready) throw new Error('não consegui carregar o Mermaid no navegador');
    const layout = process.env.JAVA_UML_LAYOUT || 'elk';
    const box = await evaluate(`(async () => {
      const src = ${JSON.stringify(code)};
      try {
        mermaid.initialize({
          startOnLoad: false,
          theme: ${JSON.stringify(theme || process.env.JAVA_UML_THEME || 'redux-color')},
          look: ${JSON.stringify(process.env.JAVA_UML_LOOK || 'neo')},
          layout: ${JSON.stringify(layout)},
          elk: { nodePlacementStrategy: ${JSON.stringify(process.env.JAVA_UML_PLACEMENT || 'NETWORK_SIMPLEX')}, mergeEdges: false, cycleBreakingAlgorithm: 'GREEDY_MODEL_ORDER', considerModelOrder: 'NODES_AND_EDGES' },
          themeCSS: ${JSON.stringify(CARD_CSS)},
          securityLevel: 'strict',
          fontFamily: 'Arial, Helvetica, sans-serif',
          markdownAutoWrap: false,
          class: { wrappingWidth: 2000 },
        });
        const { svg } = await mermaid.render('uml', src);
        const c = document.getElementById('c');
        c.innerHTML = svg;
        const el = c.querySelector('svg');
        const vb = el.viewBox && el.viewBox.baseVal;
        if (vb && vb.width) { el.style.maxWidth = 'none'; el.setAttribute('width', vb.width); el.setAttribute('height', vb.height); }
        const r = c.getBoundingClientRect();
        // posição de cada classe (para o .drawio sair com o mesmo arranjo)
        const nodes = {};
        for (const g of el.querySelectorAll('g.node')) {
          const m = /classId-(.+)-\\d+$/.exec(g.id || '');
          if (!m) continue;
          const b = g.getBoundingClientRect();
          const shape = g.querySelector('path, rect, polygon');
          const st = shape ? getComputedStyle(shape) : null;
          nodes[m[1]] = { x: b.left - r.left, y: b.top - r.top, w: b.width, h: b.height, fill: st ? st.fill : '', stroke: st ? st.stroke : '' };
        }
        // traçado de cada seta (pontos já em coordenadas da imagem), na ordem em que o Mermaid desenha
        const edges = [];
        for (const p of el.querySelectorAll('.edgePaths path, path.relation')) {
          if (!p.getTotalLength || edges.some((e) => e.el === p)) continue;
          const len = p.getTotalLength();
          const ctm = p.getScreenCTM();
          const pts = [];
          for (let d = 0; d <= len; d += 3) {
            const q = p.getPointAtLength(Math.min(d, len)).matrixTransform(ctm);
            pts.push([q.x - r.left, q.y - r.top]);
          }
          const q = p.getPointAtLength(len).matrixTransform(ctm);
          pts.push([q.x - r.left, q.y - r.top]);
          edges.push({ el: p, id: p.id || '', pts });
        }
        return { w: Math.ceil(r.width), h: Math.ceil(r.height), nodes, edges: edges.map((e) => ({ id: e.id, pts: e.pts })) };
      } catch (e) { return { error: String(e && e.message || e) }; }
    })()`);
    if (box.error) throw new Error('Mermaid não conseguiu desenhar: ' + box.error);
    geometry = { nodes: box.nodes, edges: box.edges };
    if (process.env.JAVA_UML_DEBUG) fs.writeFileSync(outFile + '.geo.json', JSON.stringify(geometry, null, 1));

    await send('Emulation.setDeviceMetricsOverride', { width: Math.max(box.w, 200), height: Math.max(box.h, 200), deviceScaleFactor: 2, mobile: false });
    const shot = await send('Page.captureScreenshot', {
      format: 'png', captureBeyondViewport: true,
      clip: { x: 0, y: 0, width: box.w, height: box.h, scale: 1 },
    });
    fs.writeFileSync(outFile, Buffer.from(shot.data, 'base64'));
  } finally {
    try { ws && ws.close(); } catch { /* ignora */ }
    server.close();
    proc.kill();
    await sleep(300);
    try { fs.rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); } catch { /* temp */ }
  }
  return geometry;
}

// Servidor só em 127.0.0.1, porta aleatória, servindo a pasta vendor (Mermaid + ELK).
function startServer() {
  const http = require('http');
  const vendor = path.join(__dirname, 'vendor');
  const page = '<!DOCTYPE html><html><head><meta charset="utf-8"></head>'
    + '<body style="margin:0;background:#fff"><div id="c" style="display:inline-block;padding:24px;background:#fff"></div>'
    + '<script src="/mermaid.min.js"></script>'
    + '<script type="module">'
    + 'try { const elk = (await import("/elk/mermaid-layout-elk.esm.min.mjs")).default; mermaid.registerLayoutLoaders(elk); } catch (e) { console.error(e); }'
    + 'window.__ready = true;</script></body></html>';
  const srv = http.createServer((req, res) => {
    const url = decodeURIComponent((req.url || '/').split('?')[0]);
    if (url === '/render.html') { res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }); res.end(page); return; }
    const file = path.normalize(path.join(vendor, url));
    if (!file.startsWith(vendor + path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile()) { res.writeHead(404); res.end(); return; }
    const type = /\.(m?js)$/.test(file) ? 'text/javascript; charset=utf-8' : 'application/octet-stream';
    res.writeHead(200, { 'Content-Type': type });
    fs.createReadStream(file).pipe(res);
  });
  return new Promise((resolve) => {
    srv.listen(0, '127.0.0.1', () => resolve({ port: srv.address().port, close: () => srv.close() }));
  });
}

// cardinalidade (1, 0..*) maior e em negrito para ler fácil
const CARD_CSS = '.edgeTerminals text, .edgeTerminals tspan, .edgeTerminals span { font-size: 17px !important; font-weight: 700 !important; fill: #111827 !important; color: #111827 !important; } .edgeLabel, .edgeLabel span, .edgeLabel text { font-size: 15px !important; }';

function sleep(ms) { return new Promise((r) => setTimeout(r, ms)); }

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (!args.dir) {
    console.error('Uso: java-uml <pasta> [--construtores] [--sem-getters] [--sem-dependencias] [--java] [--lado] [--so-mmd]');
    process.exit(2);
  }
  let dir = path.resolve(args.dir);
  if (fs.existsSync(dir) && fs.statSync(dir).isFile()) dir = path.dirname(dir);
  if (!fs.existsSync(dir)) { console.error('Pasta não encontrada: ' + dir); process.exit(2); }

  const files = collect(dir, []);
  if (!files.length) { console.error('Nenhum arquivo .java em ' + dir); process.exit(3); }

  const result = J.analyze(files, { includeTests: !!args.includeTests });
  const model = J.describe(result, args.opts);
  const code = J.toMermaid(result, args.opts);
  const mmdFile = path.join(dir, args.name + '.mmd');
  const pngFile = path.join(dir, args.name + '.png');
  fs.writeFileSync(mmdFile, code + '\n', 'utf8');

  console.log(`Pasta: ${dir}`);
  console.log(`${files.length} arquivo(s) .java, ${result.classes.length} classe(s)`);
  for (const w of result.warnings) console.log('AVISO: ' + w);
  for (const e of result.errors) console.log('ERRO ao ler: ' + e);
  if (result.ignored && result.ignored.length) console.log('Ignorada(s) por ser teste: ' + result.ignored.join(', ') + ' (use --com-testes para incluir)');

  const rels = model.relations;
  console.log('\nRelações:');
  for (const r of rels) {
    const pair = r.type === 'inheritance' || r.type === 'realization' ? `${r.to.name} -> ${r.from.name}` : `${r.from.name} -> ${r.to.name}`;
    console.log(`${r.check ? '  [CONFERIR] ' : '  '}${REL_NAMES[r.type]}: ${pair}${r.mult && r.type !== 'dependency' ? ` (${r.mult[0]} : ${r.mult[1]})` : ''}`);
    console.log(`      ${r.reason}`);
  }
  const checks = rels.filter((r) => r.check).length;
  if (model.hidden.length) {
    console.log('\nDependências redundantes escondidas (use --todas-dependencias):');
    for (const h of model.hidden) console.log(`  ${h.rel.from.name} -> ${h.rel.to.name} (já passa por ${h.via.name})`);
  }

  console.log('\nGerado: ' + mmdFile);
  let geometry = {};
  if (args.png) {
    geometry = await renderPng(code, pngFile, args.theme);
    console.log('Gerado: ' + pngFile);
  }
  const drawioFile = path.join(dir, args.name + '.drawio');
  fs.writeFileSync(drawioFile, toDrawio(model, geometry, { noColor: args.theme === 'redux', name: path.basename(dir) }), 'utf8');
  console.log('Gerado: ' + drawioFile);
  console.log(`RESUMO: ${result.classes.length} classes, ${rels.length} relações, ${checks} para conferir`);
}

main().catch((e) => { console.error('ERRO: ' + e.message); process.exit(1); });
