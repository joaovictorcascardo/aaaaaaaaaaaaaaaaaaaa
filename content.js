/* Painel "Java → UML" dentro do Mermaid Live. */
(() => {
  'use strict';
  if (window.__javaUmlLoaded) return;
  window.__javaUmlLoaded = true;

  const J = window.JavaUml || self.JavaUml;

  const DEFAULT_OPTS = {
    showFields: true,
    showMethods: true,
    showCtors: false,
    noColor: false,
    showAccessors: true,
    showDependencies: true,
    showMultiplicity: true,
    showLabels: true,
    style: 'uml',
    direction: 'TB',
  };

  const REL_INFO = {
    inheritance: { sym: '◁──', name: 'Herança' },
    realization: { sym: '◁┄┄', name: 'Realização' },
    composition: { sym: '◆──', name: 'Composição' },
    aggregation: { sym: '◇──', name: 'Agregação' },
    association: { sym: '───>', name: 'Associação' },
    dependency: { sym: '┄┄>', name: 'Dependência' },
  };

  const state = { files: [], folder: '', opts: { ...DEFAULT_OPTS }, pkgs: null, result: null, code: '' };

  /* ---------- UI ---------- */

  const host = document.createElement('div');
  host.id = 'java-uml-host';
  host.style.cssText = 'all: initial; position: fixed; z-index: 2147483646; right: 16px; bottom: 16px;';
  const root = host.attachShadow({ mode: 'open' });
  root.innerHTML = `
  <style>
    :host { all: initial; }
    * { box-sizing: border-box; font-family: system-ui, -apple-system, "Segoe UI", Roboto, sans-serif; }
    .fab {
      display: flex; align-items: center; gap: 8px; padding: 10px 16px; border: 0; border-radius: 999px;
      background: #1f2937; color: #fff; font-size: 14px; font-weight: 600; cursor: pointer;
      box-shadow: 0 6px 20px rgba(0,0,0,.25); transition: transform .15s ease, background .15s ease;
    }
    .fab:hover { background: #111827; transform: translateY(-1px); }
    .fab:active { transform: scale(.97); }
    .fab .dot { width: 10px; height: 10px; border-radius: 2px; background: #ff3670; transform: rotate(45deg); }
    .panel {
      position: absolute; right: 0; bottom: 54px; width: 380px; max-height: calc(100vh - 100px);
      display: none; flex-direction: column; background: #fff; color: #1f2937; border-radius: 14px;
      box-shadow: 0 18px 50px rgba(0,0,0,.28), 0 0 0 1px rgba(0,0,0,.06); overflow: hidden; font-size: 13px;
    }
    .panel.open { display: flex; }
    header { display: flex; align-items: center; justify-content: space-between; padding: 14px 16px 10px; }
    header h1 { margin: 0; font-size: 15px; font-weight: 700; }
    header button { border: 0; background: none; font-size: 18px; line-height: 1; cursor: pointer; color: #6b7280; padding: 4px; border-radius: 6px; }
    header button:hover { background: #f3f4f6; color: #111827; }
    .body { padding: 0 16px 16px; overflow: auto; display: flex; flex-direction: column; gap: 12px; }
    .drop {
      border: 1.5px dashed #cbd5e1; border-radius: 10px; padding: 16px; text-align: center; cursor: pointer;
      background: #f8fafc; transition: border-color .15s, background .15s;
    }
    .drop:hover, .drop.over { border-color: #ff3670; background: #fff1f4; }
    .drop strong { display: block; font-size: 14px; margin-bottom: 4px; }
    .drop span { color: #64748b; font-size: 12px; }
    .folder { font-size: 12px; color: #475569; }
    .folder b { color: #111827; }
    fieldset { border: 1px solid #e5e7eb; border-radius: 10px; padding: 8px 10px 10px; margin: 0; }
    legend { font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: .04em; color: #64748b; padding: 0 4px; }
    .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 4px 10px; }
    label { display: flex; align-items: center; gap: 6px; cursor: pointer; font-size: 12.5px; min-height: 24px; }
    input[type=checkbox], input[type=radio] { accent-color: #ff3670; margin: 0; }
    .row { display: flex; gap: 14px; flex-wrap: wrap; }
    .pkgs { max-height: 130px; overflow: auto; display: flex; flex-direction: column; gap: 2px; }
    .pkgs label { font-family: ui-monospace, Consolas, monospace; font-size: 11.5px; }
    .actions { display: flex; gap: 8px; }
    .btn { flex: 1; padding: 9px 12px; border-radius: 8px; border: 0; font-size: 13px; font-weight: 600; cursor: pointer; transition: background .15s, transform .1s; }
    .btn:active { transform: scale(.98); }
    .btn.primary { background: #ff3670; color: #fff; }
    .btn.primary:hover { background: #e62b62; }
    .btn.ghost { background: #f1f5f9; color: #1f2937; }
    .btn.ghost:hover { background: #e2e8f0; }
    .btn:disabled { opacity: .45; cursor: default; }
    .summary { font-size: 12px; color: #475569; }
    .rels { display: flex; flex-direction: column; gap: 6px; }
    .rel { border: 1px solid #e5e7eb; border-radius: 8px; padding: 7px 9px; }
    .rel.check { border-color: #f59e0b; background: #fffbeb; }
    .rel .top { display: flex; align-items: baseline; gap: 6px; flex-wrap: wrap; font-weight: 600; font-size: 12.5px; }
    .rel .sym { font-family: ui-monospace, Consolas, monospace; color: #ff3670; }
    .rel .kind { font-size: 10.5px; font-weight: 700; text-transform: uppercase; letter-spacing: .03em; color: #64748b; margin-left: auto; }
    .rel .why { color: #475569; font-size: 12px; margin-top: 3px; line-height: 1.4; }
    .rel .warn { color: #b45309; font-weight: 700; font-size: 11px; }
    .msg { padding: 8px 10px; border-radius: 8px; font-size: 12px; line-height: 1.4; }
    .msg.warn { background: #fffbeb; color: #92400e; border: 1px solid #fde68a; }
    .msg.err { background: #fef2f2; color: #991b1b; border: 1px solid #fecaca; }
    .msg.ok { background: #f0fdf4; color: #166534; border: 1px solid #bbf7d0; }
    details summary { cursor: pointer; font-weight: 700; font-size: 12px; color: #334155; padding: 2px 0; }
    .hidden { display: none !important; }
  </style>
  <div class="panel" part="panel">
    <header>
      <h1>Java → UML</h1>
      <button class="close" title="Fechar">×</button>
    </header>
    <div class="body">
      <div class="drop" tabindex="0">
        <strong>Escolher pasta com os .java</strong>
        <span>ou arraste a pasta aqui</span>
      </div>
      <input class="dir" type="file" webkitdirectory multiple hidden>
      <div class="folder hidden"></div>
      <div class="messages"></div>

      <fieldset class="pkgbox hidden">
        <legend>Pacotes</legend>
        <div class="pkgs"></div>
      </fieldset>

      <fieldset>
        <legend>Mostrar</legend>
        <div class="grid">
          <label><input type="checkbox" data-opt="showFields"> Atributos</label>
          <label><input type="checkbox" data-opt="showMethods"> Métodos</label>
          <label><input type="checkbox" data-opt="showCtors"> Construtores</label>
          <label><input type="checkbox" data-opt="showAccessors"> Getters/setters</label>
          <label><input type="checkbox" data-opt="showDependencies"> Dependências</label>
          <label><input type="checkbox" data-opt="showMultiplicity"> Multiplicidade</label>
          <label><input type="checkbox" data-opt="showLabels"> Nome nas setas</label>
          <label><input type="checkbox" data-opt="noColor"> Sem cor (branco)</label>
        </div>
      </fieldset>

      <fieldset>
        <legend>Formato</legend>
        <div class="row">
          <label><input type="radio" name="style" value="uml"> nome: Tipo</label>
          <label><input type="radio" name="style" value="java"> Tipo nome</label>
        </div>
        <div class="row">
          <label><input type="radio" name="dir" value="TB"> De cima p/ baixo</label>
          <label><input type="radio" name="dir" value="LR"> Lado a lado</label>
        </div>
      </fieldset>

      <div class="actions">
        <button class="btn primary gen" disabled>Gerar no Mermaid</button>
        <button class="btn ghost copy" disabled>Copiar código</button>
      </div>

      <div class="summary"></div>
      <details class="relbox hidden" open>
        <summary>Por que cada relação</summary>
        <div class="rels"></div>
      </details>
    </div>
  </div>
  <button class="fab" title="Gerar diagrama UML a partir de código Java"><span class="dot"></span>Java → UML</button>
  `;
  (document.body || document.documentElement).appendChild(host);

  const $ = (s) => root.querySelector(s);
  const panel = $('.panel');
  const drop = $('.drop');
  const dirInput = $('.dir');

  function esc(s) {
    return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  function setOpen(open) {
    panel.classList.toggle('open', open);
  }

  $('.fab').addEventListener('click', () => setOpen(!panel.classList.contains('open')));
  $('.close').addEventListener('click', () => setOpen(false));

  chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
    if (msg && msg.type === 'jm-toggle') {
      setOpen(!panel.classList.contains('open'));
      sendResponse({ ok: true });
    }
  });

  /* ---------- opções ---------- */

  function syncOptsToUi() {
    root.querySelectorAll('[data-opt]').forEach((el) => { el.checked = !!state.opts[el.dataset.opt]; });
    root.querySelectorAll('input[name=style]').forEach((el) => { el.checked = el.value === state.opts.style; });
    root.querySelectorAll('input[name=dir]').forEach((el) => { el.checked = el.value === state.opts.direction; });
  }

  root.querySelectorAll('[data-opt]').forEach((el) => el.addEventListener('change', () => {
    state.opts[el.dataset.opt] = el.checked;
    refresh();
  }));
  root.querySelectorAll('input[name=style]').forEach((el) => el.addEventListener('change', () => { state.opts.style = el.value; refresh(); }));
  root.querySelectorAll('input[name=dir]').forEach((el) => el.addEventListener('change', () => { state.opts.direction = el.value; refresh(); }));

  /* ---------- leitura de arquivos ---------- */

  drop.addEventListener('click', () => dirInput.click());
  drop.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); dirInput.click(); } });

  dirInput.addEventListener('change', async () => {
    const list = [...dirInput.files].filter((f) => f.name.endsWith('.java'));
    const folder = dirInput.files[0] ? (dirInput.files[0].webkitRelativePath || '').split('/')[0] : '';
    const files = await Promise.all(list.map(async (f) => ({ name: f.name, path: f.webkitRelativePath || f.name, content: await f.text() })));
    dirInput.value = '';
    await loadFiles(files, folder);
  });

  ['dragenter', 'dragover'].forEach((t) => drop.addEventListener(t, (e) => { e.preventDefault(); drop.classList.add('over'); }));
  ['dragleave', 'drop'].forEach((t) => drop.addEventListener(t, () => drop.classList.remove('over')));
  drop.addEventListener('drop', async (e) => {
    e.preventDefault();
    const entries = [...e.dataTransfer.items].map((i) => i.webkitGetAsEntry && i.webkitGetAsEntry()).filter(Boolean);
    const files = [];
    for (const entry of entries) await walkEntry(entry, '', files);
    const folder = entries.length === 1 && entries[0].isDirectory ? entries[0].name : (entries.length ? `${entries.length} itens` : '');
    await loadFiles(files, folder);
  });

  async function walkEntry(entry, prefix, out) {
    if (entry.isFile) {
      if (!entry.name.endsWith('.java')) return;
      const file = await new Promise((res, rej) => entry.file(res, rej));
      out.push({ name: file.name, path: prefix + file.name, content: await file.text() });
    } else if (entry.isDirectory) {
      const reader = entry.createReader();
      for (;;) {
        const batch = await new Promise((res, rej) => reader.readEntries(res, rej));
        if (!batch.length) break;
        for (const child of batch) await walkEntry(child, prefix + entry.name + '/', out);
      }
    }
  }

  async function loadFiles(files, folder) {
    if (!files.length) {
      showMessages([{ kind: 'err', text: 'Nenhum arquivo .java encontrado nessa pasta.' }]);
      return;
    }
    state.files = files;
    state.folder = folder;
    state.pkgs = null;
    await save();
    refresh();
  }

  /* ---------- análise ---------- */

  function analyze() {
    if (!state.files.length) { state.result = null; state.code = ''; return; }
    const result = J.analyze(state.files);
    const allPkgs = [...new Set(result.classes.map((c) => c.pkg))].sort();
    if (!state.pkgs) state.pkgs = allPkgs;
    const selected = new Set(state.pkgs.filter((p) => allPkgs.includes(p)));
    const classFilter = new Set(result.classes.filter((c) => selected.has(c.pkg)));
    state.result = { ...result, allPkgs, selected, classFilter };
    state.code = J.toMermaid(result, { ...state.opts, classFilter });
  }

  function refresh() {
    syncOptsToUi();
    try {
      analyze();
    } catch (e) {
      showMessages([{ kind: 'err', text: 'Erro ao ler o código: ' + e.message }]);
      return;
    }
    render();
  }

  function render() {
    const r = state.result;
    const hasCode = !!(r && r.classFilter.size);
    $('.gen').disabled = !hasCode;
    $('.copy').disabled = !hasCode;

    const folderEl = $('.folder');
    if (state.files.length) {
      folderEl.classList.remove('hidden');
      folderEl.innerHTML = `Pasta: <b>${esc(state.folder || '—')}</b> · ${state.files.length} arquivo(s) .java`;
    } else folderEl.classList.add('hidden');

    if (!r) { showMessages([]); $('.relbox').classList.add('hidden'); $('.summary').textContent = ''; return; }

    // pacotes
    const pkgbox = $('.pkgbox');
    if (r.allPkgs.length > 1) {
      pkgbox.classList.remove('hidden');
      $('.pkgs').innerHTML = r.allPkgs.map((p) => {
        const n = r.classes.filter((c) => c.pkg === p).length;
        return `<label><input type="checkbox" value="${esc(p)}" ${r.selected.has(p) ? 'checked' : ''}> ${esc(p)} (${n})</label>`;
      }).join('');
      $('.pkgs').querySelectorAll('input').forEach((el) => el.addEventListener('change', async () => {
        state.pkgs = [...$('.pkgs').querySelectorAll('input:checked')].map((i) => i.value);
        await save();
        refresh();
      }));
    } else pkgbox.classList.add('hidden');

    // mensagens
    const msgs = [];
    for (const w of r.warnings) msgs.push({ kind: 'warn', text: w });
    for (const e of r.errors) msgs.push({ kind: 'err', text: 'Não consegui ler: ' + e });
    if (!r.classes.length) msgs.push({ kind: 'err', text: 'Nenhuma classe encontrada nos arquivos.' });
    showMessages(msgs);

    // relações
    const rels = r.relations.filter((x) => r.classFilter.has(x.from) && r.classFilter.has(x.to)
      && (state.opts.showDependencies || x.type !== 'dependency'));
    const counts = {};
    rels.forEach((x) => { counts[x.type] = (counts[x.type] || 0) + 1; });
    const checks = rels.filter((x) => x.check).length;
    $('.summary').innerHTML = `${r.classFilter.size} classe(s) · ` +
      Object.entries(counts).map(([k, v]) => `${v} ${REL_INFO[k].name.toLowerCase()}`).join(' · ') +
      (checks ? ` · <b style="color:#b45309">${checks} para conferir</b>` : '');

    const order = ['inheritance', 'realization', 'composition', 'aggregation', 'association', 'dependency'];
    rels.sort((a, b) => (b.check - a.check) || (order.indexOf(a.type) - order.indexOf(b.type)));
    $('.relbox').classList.toggle('hidden', !rels.length);
    $('.rels').innerHTML = rels.map((x) => {
      const info = REL_INFO[x.type];
      const pair = (x.type === 'inheritance' || x.type === 'realization')
        ? `${esc(x.to.name)} <span class="sym">${info.sym}</span> ${esc(x.from.name)}`
        : `${esc(x.from.name)} <span class="sym">${info.sym}</span> ${esc(x.to.name)}`;
      return `<div class="rel ${x.check ? 'check' : ''}">
        <div class="top">${pair}${x.label ? ` <span style="font-weight:400;color:#64748b">(${esc(x.label)})</span>` : ''}<span class="kind">${info.name}</span></div>
        <div class="why">${x.check ? '<span class="warn">CONFERIR · </span>' : ''}${esc(x.reason)}</div>
      </div>`;
    }).join('');
  }

  function showMessages(list) {
    $('.messages').innerHTML = list.map((m) => `<div class="msg ${m.kind}">${esc(m.text)}</div>`).join('');
  }

  /* ---------- injeção no Mermaid Live ---------- */

  async function pakoUrl(code) {
    const st = {
      code,
      mermaid: JSON.stringify({
        theme: state.opts.noColor ? 'redux' : 'redux-color',
        look: 'neo',
        themeCSS: '.edgeTerminals text, .edgeTerminals tspan, .edgeTerminals span { font-size: 17px !important; font-weight: 700 !important; fill: #111827 !important; color: #111827 !important; }',
      }, null, 2),
      autoSync: true,
      rough: false,
      updateDiagram: true,
      panZoom: true,
    };
    const bytes = new TextEncoder().encode(JSON.stringify(st));
    const stream = new Blob([bytes]).stream().pipeThrough(new CompressionStream('deflate'));
    const buf = new Uint8Array(await new Response(stream).arrayBuffer());
    let bin = '';
    for (let i = 0; i < buf.length; i++) bin += String.fromCharCode(buf[i]);
    return 'pako:' + btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }

  $('.gen').addEventListener('click', async () => {
    if (!state.code) return;
    $('.gen').disabled = true;
    $('.gen').textContent = 'Gerando...';
    await save();
    await chrome.storage.local.set({ jm_open: true, jm_generated: true });
    const hash = await pakoUrl(state.code);
    if (location.pathname.startsWith('/edit')) {
      location.hash = hash;
      location.reload();
    } else {
      location.href = 'https://mermaid.live/edit#' + hash;
    }
  });

  $('.copy').addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(state.code);
      $('.copy').textContent = 'Copiado!';
    } catch {
      $('.copy').textContent = 'Não deu para copiar';
    }
    setTimeout(() => { $('.copy').textContent = 'Copiar código'; }, 1600);
  });

  /* ---------- persistência ---------- */

  async function save() {
    try {
      await chrome.storage.local.set({ jm_files: state.files, jm_folder: state.folder, jm_opts: state.opts, jm_pkgs: state.pkgs });
    } catch (e) {
      showMessages([{ kind: 'warn', text: 'Pasta grande demais para lembrar depois de recarregar: ' + e.message }]);
    }
  }

  (async () => {
    const s = await chrome.storage.local.get(['jm_files', 'jm_folder', 'jm_opts', 'jm_pkgs', 'jm_open', 'jm_generated']);
    state.files = s.jm_files || [];
    state.folder = s.jm_folder || '';
    state.opts = { ...DEFAULT_OPTS, ...(s.jm_opts || {}) };
    state.pkgs = s.jm_pkgs || null;
    refresh();
    if (s.jm_open) {
      setOpen(true);
      await chrome.storage.local.set({ jm_open: false, jm_generated: false });
      if (state.code && s.jm_generated) showMessages([{ kind: 'ok', text: 'Diagrama gerado no editor. Mudou alguma opção? Clique em "Gerar no Mermaid" de novo.' }]);
    }
  })();
})();
