/*
 * Java -> Mermaid classDiagram
 * Lê código-fonte Java (sem compilar) e aplica regras fixas de UML:
 *   extends                                   -> herança        <|--
 *   implements                                -> realização     <|..
 *   atributo criado com new dentro da classe   -> composição     *--
 *   atributo recebido de fora (param/setter)   -> agregação      o--
 *   atributo de enum / sem evidência           -> associação     -->
 *   tipo usado só em métodos/params/locais     -> dependência    ..>
 * Funciona no navegador (window.JavaUml) e no Node (module.exports).
 */
(function (root) {
  'use strict';

  const MODIFIERS = new Set(['public', 'protected', 'private', 'abstract', 'static', 'final',
    'sealed', 'non-sealed', 'strictfp', 'transient', 'volatile', 'synchronized', 'native', 'default']);

  const MANY_TYPES = new Set(['List', 'ArrayList', 'LinkedList', 'Set', 'HashSet', 'TreeSet',
    'LinkedHashSet', 'SortedSet', 'NavigableSet', 'Collection', 'Queue', 'Deque', 'ArrayDeque',
    'Stack', 'Vector', 'Iterable', 'PriorityQueue', 'CopyOnWriteArrayList', 'EnumSet', 'Stream']);
  const MAP_TYPES = new Set(['Map', 'HashMap', 'TreeMap', 'LinkedHashMap', 'SortedMap',
    'NavigableMap', 'ConcurrentHashMap', 'EnumMap', 'Hashtable']);
  const ADD_METHODS = new Set(['add', 'addFirst', 'addLast', 'push', 'offer', 'offerFirst',
    'offerLast', 'put', 'putIfAbsent', 'set', 'addAll']);

  /* ---------- limpeza ---------- */

  // Remove comentários e esvazia literais de texto/char, preservando posições aproximadas.
  function stripJava(src) {
    let out = '';
    let i = 0;
    const n = src.length;
    while (i < n) {
      const c = src[i];
      const d = src[i + 1];
      if (c === '/' && d === '/') {
        while (i < n && src[i] !== '\n') i++;
      } else if (c === '/' && d === '*') {
        i += 2;
        while (i < n && !(src[i] === '*' && src[i + 1] === '/')) i++;
        i += 2;
        out += ' ';
      } else if (c === '"' && src.startsWith('"""', i)) {
        i += 3;
        while (i < n && !src.startsWith('"""', i)) { if (src[i] === '\\') i++; i++; }
        i += 3;
        out += '""';
      } else if (c === '"') {
        i++;
        while (i < n && src[i] !== '"' && src[i] !== '\n') { if (src[i] === '\\') i++; i++; }
        i++;
        out += '""';
      } else if (c === '\'') {
        i++;
        while (i < n && src[i] !== '\'' && src[i] !== '\n') { if (src[i] === '\\') i++; i++; }
        i++;
        out += '\'_\'';
      } else {
        out += c;
        i++;
      }
    }
    return out;
  }

  function stripAnnotations(s) {
    // @Anotacao  ou  @Anotacao(...) com parênteses aninhados
    let out = '';
    let i = 0;
    while (i < s.length) {
      if (s[i] === '@' && /[A-Za-z]/.test(s[i + 1] || '') && !s.startsWith('@interface', i)) {
        i++;
        while (i < s.length && /[\w.]/.test(s[i])) i++;
        let j = i;
        while (j < s.length && /\s/.test(s[j])) j++;
        if (s[j] === '(') {
          let depth = 0;
          for (; j < s.length; j++) {
            if (s[j] === '(') depth++;
            else if (s[j] === ')') { depth--; if (depth === 0) { j++; break; } }
          }
          i = j;
        }
        out += ' ';
      } else {
        out += s[i++];
      }
    }
    return out;
  }

  function matchClose(s, openIdx, open, close) {
    let depth = 0;
    for (let i = openIdx; i < s.length; i++) {
      if (s[i] === open) depth++;
      else if (s[i] === close) { depth--; if (depth === 0) return i; }
    }
    return s.length - 1;
  }

  // Divide por vírgula no nível 0 de () [] {} e <> (genéricos)
  function splitTopLevel(s, sep) {
    const parts = [];
    let depth = 0;
    let angle = 0;
    let cur = '';
    for (let i = 0; i < s.length; i++) {
      const c = s[i];
      if (c === '(' || c === '[' || c === '{') depth++;
      else if (c === ')' || c === ']' || c === '}') depth--;
      else if (c === '<' && /[\w\s?]/.test(s[i + 1] || '') && /[\w\s]/.test(s[i - 1] || '') && looksGeneric(s, i)) angle++;
      else if (c === '>' && angle > 0 && s[i - 1] !== '-') angle--;
      if (c === sep && depth === 0 && angle === 0) { parts.push(cur); cur = ''; }
      else cur += c;
    }
    if (cur.trim()) parts.push(cur);
    return parts;
  }

  // "<" é genérico se fecha com ">" antes de ; ( ) = && ||
  function looksGeneric(s, i) {
    let depth = 0;
    for (let j = i; j < s.length; j++) {
      const c = s[j];
      if (c === '<') depth++;
      else if (c === '>') { depth--; if (depth === 0) return true; }
      else if (/[;(){}=&|+*\/]/.test(c)) return false;
    }
    return false;
  }

  /* ---------- divisão em membros ---------- */

  // Divide o corpo de um tipo (ou o arquivo) em membros:
  //  {kind:'stmt', text}            termina com ;
  //  {kind:'block', header, body}   termina com { ... }
  function splitMembers(text) {
    const members = [];
    let header = '';
    let i = 0;
    let paren = 0;
    while (i < text.length) {
      const c = text[i];
      if (c === '(') paren++;
      if (c === ')') paren--;
      if (paren === 0 && c === ';') {
        if (header.trim()) members.push({ kind: 'stmt', text: header.trim() });
        header = '';
        i++;
        continue;
      }
      if (paren === 0 && c === '{') {
        const close = matchClose(text, i, '{', '}');
        const h = header.trim();
        // inicializador de campo (array, classe anônima, lambda) -> continua até ;
        if (/=/.test(h.replace(/==|!=|<=|>=/g, '')) || /->\s*$/.test(h)) {
          header += text.slice(i, close + 1);
          i = close + 1;
          continue;
        }
        members.push({ kind: 'block', header: h, body: text.slice(i + 1, close) });
        header = '';
        i = close + 1;
        continue;
      }
      if (c === '}' && paren === 0) { i++; continue; }
      header += c;
      i++;
    }
    if (header.trim()) members.push({ kind: 'stmt', text: header.trim() });
    return members;
  }

  /* ---------- tipos ---------- */

  // Lê um tipo no início de s: Nome(.Nome)*(<...>)?([])*  -> {type, rest}
  function readType(s) {
    s = s.trimStart();
    const m = /^[A-Za-z_$][\w$]*(\s*\.\s*[A-Za-z_$][\w$]*)*/.exec(s);
    if (!m) return null;
    let i = m[0].length;
    let j = i;
    while (j < s.length && /\s/.test(s[j])) j++;
    if (s[j] === '<') { i = matchClose(s, j, '<', '>') + 1; }
    for (;;) {
      let k = i;
      while (k < s.length && /\s/.test(s[k])) k++;
      if (s[k] === '[' && s[k + 1] !== undefined) {
        let k2 = k + 1;
        while (k2 < s.length && /\s/.test(s[k2])) k2++;
        if (s[k2] === ']') { i = k2 + 1; continue; }
      }
      if (s.startsWith('...', k)) { i = k + 3; continue; }
      break;
    }
    return { type: s.slice(0, i).replace(/\s+/g, ' ').replace(/\s*([<>,\[\].])\s*/g, '$1').replace(/,/g, ', '), rest: s.slice(i) };
  }

  function simpleName(qualified) {
    const parts = qualified.split('.');
    return parts[parts.length - 1];
  }

  // Analisa um tipo: base, argumentos genéricos, se é array/varargs
  function parseType(t) {
    t = t.trim();
    let array = 0;
    while (/(\[\]|\.\.\.)$/.test(t)) { array++; t = t.replace(/(\[\]|\.\.\.)$/, '').trim(); }
    const lt = t.indexOf('<');
    let base = t;
    let args = [];
    if (lt >= 0) {
      base = t.slice(0, lt).trim();
      const inner = t.slice(lt + 1, t.lastIndexOf('>'));
      args = splitTopLevel(inner, ',').map((a) => a.trim().replace(/^\?\s*(extends|super)\s+/, '').trim()).filter((a) => a && a !== '?');
    }
    return { base: simpleName(base), args: args.map(parseType), array, raw: t };
  }

  function identifiersIn(s) {
    return s.match(/\b[A-Za-z_$][\w$]*\b/g) || [];
  }

  /* ---------- parse de arquivo ---------- */

  function takeModifiers(s) {
    const mods = [];
    s = s.trim();
    for (;;) {
      const m = /^(non-sealed|[a-z]+)\b\s*/.exec(s);
      if (m && MODIFIERS.has(m[1])) { mods.push(m[1]); s = s.slice(m[0].length); } else break;
    }
    return { mods, rest: s };
  }

  function visibilityOf(mods, inInterface) {
    if (mods.includes('public')) return '+';
    if (mods.includes('private')) return '-';
    if (mods.includes('protected')) return '#';
    return inInterface ? '+' : '~';
  }

  function parseParams(s) {
    const out = [];
    if (!s.trim()) return out;
    for (let p of splitTopLevel(s, ',')) {
      p = stripAnnotations(p).replace(/\bfinal\b/g, '').trim();
      const rt = readType(p);
      if (!rt) continue;
      const name = (rt.rest.trim().match(/^[\w$]+/) || [''])[0];
      out.push({ type: rt.type, name });
    }
    return out;
  }

  const TYPE_DECL = /^(class|interface|enum|record|@interface)\s+([A-Za-z_$][\w$]*)/;

  function parseTypeHeader(header) {
    const h = stripAnnotations(header).trim();
    const { mods, rest } = takeModifiers(h);
    const m = TYPE_DECL.exec(rest);
    if (!m) return null;
    let after = rest.slice(m[0].length).trim();
    let typeParams = '';
    if (after.startsWith('<')) {
      const close = matchClose(after, 0, '<', '>');
      typeParams = after.slice(1, close).trim();
      after = after.slice(close + 1).trim();
    }
    let recordParams = '';
    if (m[1] === 'record' && after.startsWith('(')) {
      const close = matchClose(after, 0, '(', ')');
      recordParams = after.slice(1, close);
      after = after.slice(close + 1).trim();
    }
    const grab = (kw) => {
      const re = new RegExp('\\b' + kw + '\\b([\\s\\S]*?)(?=\\b(?:extends|implements|permits)\\b|$)');
      const mm = re.exec(after);
      return mm ? splitTopLevel(mm[1], ',').map((x) => x.trim()).filter(Boolean) : [];
    };
    return {
      kind: m[1] === '@interface' ? 'annotation' : m[1],
      name: m[2],
      mods,
      typeParams,
      recordParams,
      extends: grab('extends'),
      implements: grab('implements'),
    };
  }

  function parseMethodLike(header, className, inInterface) {
    const h = stripAnnotations(header).trim();
    const paren = h.indexOf('(');
    if (paren < 0) return null;
    const close = matchClose(h, paren, '(', ')');
    const before = h.slice(0, paren).trim();
    const nameM = /([A-Za-z_$][\w$]*)\s*$/.exec(before);
    if (!nameM) return null;
    const name = nameM[1];
    let prefix = before.slice(0, nameM.index).trim();
    const { mods, rest } = takeModifiers(prefix);
    prefix = rest;
    // parâmetros de tipo do método <T>
    let generic = '';
    if (prefix.startsWith('<')) {
      const c = matchClose(prefix, 0, '<', '>');
      generic = prefix.slice(1, c);
      prefix = prefix.slice(c + 1).trim();
    }
    const returnType = prefix.trim();
    const isCtor = !returnType && name === className;
    if (!returnType && !isCtor) return null;
    if (/^(if|for|while|switch|catch|return|new|else|do|try|synchronized)$/.test(name)) return null;
    return {
      name,
      mods,
      generic,
      returnType: isCtor ? '' : returnType.replace(/\s+/g, ' '),
      params: parseParams(h.slice(paren + 1, close)),
      isCtor,
      visibility: visibilityOf(mods, inInterface),
      isStatic: mods.includes('static'),
      isAbstract: mods.includes('abstract'),
    };
  }

  function parseField(text, inInterface) {
    const t = stripAnnotations(text).trim();
    const { mods, rest } = takeModifiers(t);
    const rt = readType(rest);
    if (!rt) return [];
    if (/^(return|throw|package|import|assert|break|continue|yield)$/.test(rt.type)) return [];
    const fields = [];
    for (const decl of splitTopLevel(rt.rest, ',')) {
      const m = /^\s*([A-Za-z_$][\w$]*)\s*((?:\[\s*\])*)\s*(?:=([\s\S]*))?$/.exec(decl);
      if (!m) continue;
      fields.push({
        name: m[1],
        type: rt.type + (m[2] ? m[2].replace(/\s/g, '') : ''),
        init: (m[3] || '').trim(),
        mods,
        visibility: visibilityOf(mods, inInterface),
        isStatic: mods.includes('static') || inInterface,
        isFinal: mods.includes('final') || inInterface,
      });
    }
    return fields;
  }

  function parseTypeBody(info, body, pkg, imports, fileName, outer, out) {
    const cls = {
      name: info.name,
      kind: info.kind,
      pkg,
      file: fileName,
      outer,
      typeParams: info.typeParams,
      isAbstract: info.mods.includes('abstract'),
      extends: info.extends,
      implements: info.implements,
      imports,
      fields: [],
      methods: [],
      ctors: [],
      initializers: [],
      enumConstants: [],
    };
    const inInterface = info.kind === 'interface' || info.kind === 'annotation';
    out.push(cls);

    if (info.kind === 'record' && info.recordParams) {
      for (const p of parseParams(info.recordParams)) {
        cls.fields.push({ name: p.name, type: p.type, init: '', mods: ['private', 'final'], visibility: '-', isStatic: false, isFinal: true, fromRecord: true });
      }
    }

    let rest = body;
    if (info.kind === 'enum') {
      // constantes até o primeiro ; no nível 0
      let depth = 0;
      let cut = -1;
      for (let i = 0; i < body.length; i++) {
        const c = body[i];
        if (c === '(' || c === '{') depth++;
        else if (c === ')' || c === '}') depth--;
        else if (c === ';' && depth === 0) { cut = i; break; }
      }
      const constText = cut >= 0 ? body.slice(0, cut) : body;
      rest = cut >= 0 ? body.slice(cut + 1) : '';
      for (const c of splitTopLevel(constText, ',')) {
        const m = /^\s*([A-Za-z_$][\w$]*)/.exec(stripAnnotations(c));
        if (m) cls.enumConstants.push(m[1]);
      }
    }

    for (const mem of splitMembers(rest)) {
      if (mem.kind === 'block') {
        const nested = parseTypeHeader(mem.header);
        if (nested) { parseTypeBody(nested, mem.body, pkg, imports, fileName, cls.name, out); continue; }
        const h = stripAnnotations(mem.header).trim();
        if (h === '' || h === 'static') { cls.initializers.push(mem.body); continue; }
        const m = parseMethodLike(mem.header, cls.name, inInterface);
        if (m) {
          m.body = mem.body;
          if (inInterface && !m.mods.includes('static') && !m.mods.includes('default') && !m.mods.includes('private')) m.isAbstract = false;
          (m.isCtor ? cls.ctors : cls.methods).push(m);
        }
      } else {
        const text = mem.text;
        const nested = parseTypeHeader(text);
        if (nested) continue;
        const beforeEq = text.split('=')[0];
        if (beforeEq.includes('(')) {
          const m = parseMethodLike(text, cls.name, inInterface);
          if (m) {
            m.body = '';
            if (inInterface && !m.mods.includes('static') && !m.mods.includes('default')) m.isAbstract = true;
            (m.isCtor ? cls.ctors : cls.methods).push(m);
            continue;
          }
        }
        cls.fields.push(...parseField(text, inInterface));
      }
    }
    return cls;
  }

  function parseFile(source, fileName) {
    const clean = stripJava(source);
    const pkgM = /\bpackage\s+([\w.]+)\s*;/.exec(clean);
    const pkg = pkgM ? pkgM[1] : '(sem pacote)';
    const imports = [];
    const reImp = /\bimport\s+(static\s+)?([\w.]+(?:\.\*)?)\s*;/g;
    let im;
    while ((im = reImp.exec(clean))) if (!im[1]) imports.push(im[2]);
    const out = [];
    for (const mem of splitMembers(clean)) {
      if (mem.kind !== 'block') continue;
      const info = parseTypeHeader(mem.header);
      if (info) parseTypeBody(info, mem.body, pkg, imports, fileName, null, out);
    }
    return out;
  }

  /* ---------- análise de relações ---------- */

  function escapeRe(s) { return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }

  // Classe de teste: Teste(s)/Test(s), *Test(s)/*Teste(s), ou arquivo em pasta test/tests/teste/testes
  function isTestClass(c, f) {
    if (/(Test|Tests|Teste|Testes)$/.test(c.name)) return true;
    const p = String((f && (f.path || f.name)) || '').replace(/\\/g, '/');
    return /(^|\/)(test|tests|teste|testes)\//i.test(p);
  }

  function analyze(files, opts) {
    opts = Object.assign({ includeDependencies: true, includeTests: false }, opts || {});
    const classes = [];
    const errors = [];
    const ignored = [];
    for (const f of files) {
      try {
        for (const c of parseFile(f.content, f.name)) {
          if (!opts.includeTests && isTestClass(c, f)) { ignored.push(c.name); continue; }
          classes.push(c);
        }
      } catch (e) { errors.push(f.name + ': ' + e.message); }
    }
    // pasta só de testes (ex.: gerou o diagrama da própria pasta "testes"): mostra tudo
    if (!classes.length && ignored.length) {
      ignored.length = 0;
      for (const f of files) { try { classes.push(...parseFile(f.content, f.name)); } catch { /* já reportado */ } }
    }

    // ids únicos (nomes repetidos em pacotes diferentes)
    const byName = new Map();
    for (const c of classes) {
      if (!byName.has(c.name)) byName.set(c.name, []);
      byName.get(c.name).push(c);
    }
    const warnings = [];
    for (const [name, list] of byName) {
      list.forEach((c, idx) => { c.id = idx === 0 ? name : name + '_' + (idx + 1); });
      if (list.length > 1) warnings.push(`Existem ${list.length} classes chamadas "${name}" em pacotes diferentes (${list.map((c) => c.pkg).join(', ')}). Selecione só um pacote para evitar confusão.`);
    }

    function resolve(name, from) {
      const list = byName.get(simpleName(name));
      if (!list) return null;
      if (list.length === 1) return list[0];
      const same = list.find((c) => c.pkg === from.pkg);
      if (same) return same;
      const imp = list.find((c) => from.imports.some((i) => i === c.pkg + '.' + c.name || i === c.pkg + '.*'));
      return imp || list[0];
    }

    // todos os tipos conhecidos referenciados em uma string de tipo
    function knownTypesIn(typeStr, from) {
      const found = [];
      for (const id of identifiersIn(typeStr)) {
        const c = resolve(id, from);
        if (c && c !== from && !found.includes(c)) found.push(c);
      }
      return found;
    }

    function isSubtypeOf(sub, sup, seen) {
      seen = seen || new Set();
      if (!sub || seen.has(sub)) return false;
      seen.add(sub);
      if (sub === sup) return true;
      for (const p of [...sub.extends, ...sub.implements]) {
        const pc = resolve(parseType(p).base, sub);
        if (pc && isSubtypeOf(pc, sup, seen)) return true;
      }
      return false;
    }

    const relations = [];
    const relKey = new Set();
    function addRel(r) {
      const key = [r.from.id, r.to.id, r.type, r.label || ''].join('|');
      if (relKey.has(key)) return;
      relKey.add(key);
      relations.push(r);
    }

    for (const c of classes) {
      // herança / realização
      const isIface = c.kind === 'interface';
      for (const e of c.extends) {
        const p = resolve(parseType(e).base, c);
        if (p) addRel({ type: 'inheritance', from: p, to: c, reason: `${c.name} extends ${p.name}` });
      }
      for (const e of c.implements) {
        const p = resolve(parseType(e).base, c);
        if (p) addRel({ type: 'realization', from: p, to: c, reason: `${c.name} implements ${p.name}` });
      }
      if (isIface) { /* interfaces só herdam */ }

      const allCode = [
        ...c.ctors.map((m) => ({ m, body: m.body || '' })),
        ...c.methods.map((m) => ({ m, body: m.body || '' })),
        ...c.initializers.map((b) => ({ m: { params: [], name: '(bloco)' }, body: b })),
      ];

      const structuralTargets = new Set();

      for (const f of c.fields) {
        const pt = parseType(f.type);
        let many = pt.array > 0 || MANY_TYPES.has(pt.base);
        let optional = pt.base === 'Optional';
        let targetsTypes;
        if (MAP_TYPES.has(pt.base) && pt.args.length === 2) { many = true; targetsTypes = [pt.args[1].raw, pt.args[0].raw]; }
        else if ((many || optional) && pt.args.length) targetsTypes = pt.args.map((a) => a.raw);
        // Caixa<Produto> é um atributo do tipo Caixa; o Produto é só parâmetro do genérico
        else targetsTypes = [pt.args.length ? pt.base : pt.raw];
        if (pt.array > 0 && !pt.args.length) targetsTypes = [pt.raw];

        const targets = [];
        for (const tt of targetsTypes) for (const k of knownTypesIn(tt, c)) if (!targets.includes(k)) targets.push(k);
        if (!targets.length) continue;

        for (const target of targets) {
          structuralTargets.add(target);
          const ev = { internal: [], external: [] };
          // componente de record: sempre vem de fora, pelo construtor canônico
          if (f.fromRecord) ev.external.push(`"${f.name}" é componente do record (recebido no construtor)`);
          const fName = escapeRe(f.name);
          const creates = (expr) => {
            const m = /^\s*new\s+([\w.]+)/.exec(expr);
            if (!m) return false;
            const created = resolve(simpleName(m[1]), c);
            return created ? (created === target || isSubtypeOf(created, target)) : !many;
          };

          if (!many) {
            if (f.init && creates(f.init)) ev.internal.push(`declarado como "${f.name} = ${short(f.init)}"`);
            for (const { m, body } of allCode) {
              const re = new RegExp('(?:\\bthis\\s*\\.\\s*|(?<![\\w.$]))' + fName + '\\s*=(?!=)\\s*([^;]+);', 'g');
              let a;
              while ((a = re.exec(body))) {
                const rhs = a[1].trim();
                const where = m.isCtor ? 'no construtor' : (m.name === '(bloco)' ? 'num bloco inicializador' : `em ${m.name}()`);
                if (creates(rhs)) ev.internal.push(`"${f.name} = ${short(rhs)}" ${where}`);
                else if (m.params.some((p) => p.name === rhs)) ev.external.push(`"${f.name}" recebe o parâmetro "${rhs}" ${where}`);
              }
            }
          } else {
            // coleção / array: olhar como os ELEMENTOS entram
            for (const { m, body } of allCode) {
              const where = m.isCtor ? 'no construtor' : `em ${m.name}()`;
              // coleção inteira recebida de fora
              const reAssign = new RegExp('(?:\\bthis\\s*\\.\\s*|(?<![\\w.$]))' + fName + '\\s*=(?!=)\\s*([^;]+);', 'g');
              let a;
              while ((a = reAssign.exec(body))) {
                const rhs = a[1].trim();
                if (m.params.some((p) => p.name === rhs)) ev.external.push(`a coleção "${f.name}" inteira vem do parâmetro "${rhs}" ${where}`);
              }
              // f.add(x) / f.put(k, x) / f[i] = x
              const reAdd = new RegExp('(?:\\bthis\\s*\\.\\s*|(?<![\\w.$]))' + fName + '\\s*\\.\\s*(\\w+)\\s*\\(', 'g');
              while ((a = reAdd.exec(body))) {
                if (!ADD_METHODS.has(a[1])) continue;
                const open = a.index + a[0].length - 1;
                const close = matchClose(body, open, '(', ')');
                const args = splitTopLevel(body.slice(open + 1, close), ',');
                const val = (args[args.length - 1] || '').trim();
                classifyElement(val, m, body, where, `${f.name}.${a[1]}(${short(val)})`);
              }
              const reIdx = new RegExp('(?:\\bthis\\s*\\.\\s*|(?<![\\w.$]))' + fName + '\\s*\\[[^\\]]*\\]\\s*=(?!=)\\s*([^;]+);', 'g');
              while ((a = reIdx.exec(body))) classifyElement(a[1].trim(), m, body, where, `${f.name}[...] = ${short(a[1].trim())}`);
            }
            if (f.init && /^\s*\{/.test(f.init) && new RegExp('\\bnew\\s+' + escapeRe(target.name) + '\\b').test(f.init)) ev.internal.push(`array inicializado com new ${target.name}(...)`);
          }

          function classifyElement(val, m, body, where, txt) {
            if (creates(val)) { ev.internal.push(`"${txt}" ${where}: objeto criado ali mesmo`); return; }
            const id = (/^[A-Za-z_$][\w$]*$/.exec(val) || [])[0];
            if (!id) return;
            if (m.params.some((p) => p.name === id)) { ev.external.push(`"${txt}" ${where}: "${id}" veio por parâmetro`); return; }
            const local = new RegExp('\\b' + escapeRe(id) + '\\s*=(?!=)\\s*(new\\s+[\\w.]+)').exec(body);
            if (local && creates(local[1])) ev.internal.push(`"${txt}" ${where}: "${id}" foi criado com ${local[1]}(...) no próprio método`);
          }

          let type;
          let reason;
          let check = false;
          const isEnum = target.kind === 'enum';
          if (isEnum) {
            type = 'association';
            reason = `atributo "${f.name}" é de um enum (valor fixo, não é parte nem agregado)`;
          } else if (ev.internal.length && !ev.external.length) {
            type = 'composition';
            reason = `${c.name} cria o objeto: ${ev.internal[0]}. A parte nasce e morre com o todo.`;
          } else if (ev.external.length && !ev.internal.length) {
            type = 'aggregation';
            reason = `${c.name} recebe o objeto pronto: ${ev.external[0]}. Ele existe fora de ${c.name}.`;
          } else if (ev.external.length && ev.internal.length) {
            type = 'aggregation';
            check = true;
            reason = `${c.name} às vezes cria (${ev.internal[0]}) e às vezes recebe de fora (${ev.external[0]}). Considerado agregação.`;
          } else {
            type = 'association';
            check = true;
            reason = `não há "new" nem parâmetro atribuído a "${f.name}". Associação simples; confira no código.`;
          }
          // Atributo único: "1" só se sempre tem valor (preenchido na declaração ou em todo construtor).
          // Começa vazio e é preenchido depois, recebe null ou o código testa == null → "0..1".
          let optWhy = '';
          if (!many && !optional) {
            const assignRe = new RegExp('(?:\\bthis\\s*\\.\\s*|(?<![\\w.$]))' + fName + '\\s*=(?!=)\\s*([^;]+);');
            const nullRe = new RegExp('(?:\\bthis\\s*\\.\\s*|(?<![\\w.$]))' + fName + '\\s*[!=]=\\s*null\\b|\\bnull\\s*[!=]=\\s*(?:this\\s*\\.\\s*)?' + fName + '\\b');
            const setsNull = new RegExp('(?:\\bthis\\s*\\.\\s*|(?<![\\w.$]))' + fName + '\\s*=(?!=)\\s*null\\s*;');
            const initOk = f.init && !/^\s*null\s*$/.test(f.init);
            const blockOk = c.initializers.some((b) => assignRe.test(b));
            // construtores que delegam com this(...) contam pelo construtor chamado
            const ctors = c.ctors.filter((m) => !/^\s*this\s*\(/.test(m.body || ''));
            const ctorOk = f.fromRecord || ctors.length > 0 && ctors.every((m) => {
              const a = assignRe.exec(m.body || '');
              return a && a[1].trim() !== 'null';
            });
            const all = allCode.map((x) => x.body).join('\n');
            if (nullRe.test(all)) optWhy = `o código testa "${f.name} == null"`;
            else if (setsNull.test(all)) optWhy = `"${f.name}" recebe null em algum ponto`;
            else if (!initOk && !blockOk && !ctorOk) optWhy = `"${f.name}" começa vazio e só é preenchido depois (fora do construtor)`;
            if (optWhy) reason += ` Cardinalidade 0..1: ${optWhy}.`;
          }
          addRel({
            type, from: c, to: target, label: f.name, reason, check,
            mult: many ? ['1', '0..*'] : (optional || optWhy) ? ['1', '0..1'] : ['1', '1'],
          });
        }
      }

      // dependências: tipos conhecidos usados em assinaturas ou corpos que não são estruturais
      if (opts.includeDependencies) {
        const supers = new Set([...c.extends, ...c.implements].map((e) => resolve(parseType(e).base, c)).filter(Boolean));
        const deps = new Map();
        const manyUse = new Set();
        const note = (target, why, many) => {
          if (!target || target === c || structuralTargets.has(target) || supers.has(target)) return;
          if (target.outer === c.name) return;
          if (many) manyUse.add(target);
          if (!deps.has(target)) deps.set(target, why);
        };
        for (const m of [...c.ctors, ...c.methods]) {
          for (const p of m.params) for (const k of knownTypesIn(p.type, c)) note(k, `parâmetro "${p.name}" de ${m.isCtor ? 'construtor' : m.name + '()'}`);
          if (m.returnType) for (const k of knownTypesIn(m.returnType, c)) note(k, `retorno de ${m.name}()`);
        }
        // valor inicial de atributo também conta (ex.: padrao = new Pix())
        for (const f of c.fields) {
          if (!f.init) continue;
          for (const id of new Set(identifiersIn(f.init))) note(resolve(id, c), `atributo "${f.name}" começa com ${short(f.init)}`);
        }
        for (const { m, body } of allCode) {
          for (const id of new Set(identifiersIn(body))) {
            const k = resolve(id, c);
            if (!k) continue;
            const ctx = new RegExp('\\bnew\\s+' + escapeRe(id) + '\\b').test(body) ? `cria "new ${id}(...)"` : `usa ${id}`;
            note(k, `${m.isCtor ? 'construtor' : (m.name === '(bloco)' ? 'bloco' : m.name + '()')} ${ctx}`);
          }
        }
        const usedAsMany = (t) => {
          if (manyUse.has(t)) return true;
          const n = escapeRe(t.name);
          const code = [...c.ctors, ...c.methods].map((m) => (m.params.map((p) => p.type).join(' ') + ' ' + m.returnType + ' ' + (m.body || ''))).join('\n') + '\n' + c.initializers.join('\n');
          return new RegExp('\\b' + n + '\\s*(\\[\\s*\\]|\\.\\.\\.)').test(code)
            || new RegExp('\\b(' + [...MANY_TYPES, ...MAP_TYPES].join('|') + ')\\s*<[^;(){}]*\\b' + n + '\\b').test(code);
        };
        // "Só repassa": T aparece apenas em "T x = new T(...)" e x só é entregue em "new B(..., x, ...)".
        // Ex.: Main cria o Pix só para entregar ao Menu. Guarda os B para o describe decidir se esconde.
        const passedOnlyTo = (t) => {
          const n = escapeRe(t.name);
          const sigs = [...c.ctors, ...c.methods].map((m) => m.params.map((p) => p.type).join(' ') + ' ' + (m.returnType || '')).join(' ');
          if (new RegExp('\\b' + n + '\\b').test(sigs)) return null;
          const code = allCode.map((x) => x.body).join('\n');
          const total = (code.match(new RegExp('\\b' + n + '\\b', 'g')) || []).length;
          const decl = new RegExp('\\b' + n + '\\s+([A-Za-z_$][\\w$]*)\\s*=\\s*new\\s+' + n + '\\s*\\(', 'g');
          const vars = [];
          let d;
          while ((d = decl.exec(code))) vars.push(d[1]);
          if (!vars.length || total !== vars.length * 2) return null;
          const targets = new Set();
          for (const v of vars) {
            const others = (code.match(new RegExp('(?<![\\w$.])' + escapeRe(v) + '\\b', 'g')) || []).length - 1;
            if (others < 1) return null;
            let found = 0;
            const reNew = /\bnew\s+([\w.]+)\s*(?:<[^>]*>)?\s*\(/g;
            let a;
            while ((a = reNew.exec(code))) {
              const open = a.index + a[0].length - 1;
              const close = matchClose(code, open, '(', ')');
              const args = splitTopLevel(code.slice(open + 1, close), ',').map((x) => x.trim());
              const hits = args.filter((x) => x === v).length;
              const b = resolve(simpleName(a[1]), c);
              if (hits && b) { found += hits; targets.add(b); }
            }
            if (found !== others) return null;
          }
          return targets.size ? [...targets] : null;
        };
        for (const [target, why] of deps) addRel({ type: 'dependency', from: c, to: target, mult: ['1', usedAsMany(target) ? '0..*' : '1'], reason: `${c.name} só usa ${target.name} dentro de método (${why}), sem guardar em atributo.`, passedTo: passedOnlyTo(target) });
      }
    }

    return { classes, relations, warnings, errors, ignored };
  }

  function short(s) {
    s = s.replace(/\s+/g, ' ').trim();
    return s.length > 50 ? s.slice(0, 47) + '...' : s;
  }

  /* ---------- geração Mermaid ---------- */

  function mmType(t) {
    return (t || '').replace(/\s+/g, ' ').replace(/</g, '~').replace(/>/g, '~').replace(/\s*~\s*/g, '~');
  }

  function cleanMember(s) {
    return s.replace(/[{}"]/g, '');
  }

  // Getter/setter de verdade: get/is + nome de um atributo da própria classe (sem parâmetros),
  // ou set + atributo (1 parâmetro). Métodos de interface nunca são escondidos (são o contrato).
  function isAccessor(m, c) {
    if (c.kind === 'interface' || m.isAbstract) return false;
    const mm = /^(get|set|is)([A-Z]\w*)$/.exec(m.name);
    if (!mm) return false;
    const field = c.fields.find((f) => f.name.toLowerCase() === mm[2].toLowerCase());
    if (!field) return false;
    if (mm[1] === 'set') return m.params.length === 1;
    if (mm[1] === 'is') return m.params.length === 0 && /^boolean$/i.test(field.type);
    return m.params.length === 0;
  }

  const DEFAULT_VIEW = {
    showFields: true, showMethods: true, showCtors: false, showAccessors: true, showDependencies: true,
    showMultiplicity: true, showLabels: true, packageVisibility: false, style: 'uml', direction: 'TB', classFilter: null,
    allDependencies: false,
  };

  // Modelo comum (texto já formatado) usado pelo Mermaid e pelo draw.io
  function describe(result, opts) {
    opts = Object.assign({}, DEFAULT_VIEW, opts || {});
    const visible = result.classes.filter((c) => !opts.classFilter || opts.classFilter.has(c));
    const visSet = new Set(visible);
    // sem modificador (pacote): atributo vira -, método vira + (a menos que peça o ~ da UML)
    const vis = (v, isField) => (v === '~' && !opts.packageVisibility ? (isField ? '-' : '+') : v);
    const type = (t) => (t || '').replace(/\s+/g, ' ').trim();
    const fmtParams = (params) => params.map((p) => (opts.style === 'uml' ? `${p.name}: ${type(p.type)}` : `${type(p.type)} ${p.name}`)).join(', ');

    const classes = visible.map((c) => {
      let stereotype = '';
      if (c.kind === 'interface') stereotype = 'interface';
      else if (c.kind === 'enum') stereotype = 'enumeration';
      else if (c.kind === 'record') stereotype = 'record';
      else if (c.kind === 'annotation') stereotype = 'annotation';
      else if (c.isAbstract) stereotype = 'abstract';

      const fields = [];
      if (c.kind === 'enum') for (const e of c.enumConstants) fields.push({ text: e, isStatic: false, isConst: true });
      if (opts.showFields) {
        for (const f of c.fields) {
          const fv = vis(f.visibility, true);
          fields.push({
            text: opts.style === 'uml' ? `${fv}${f.name}: ${type(f.type)}` : `${fv}${type(f.type)} ${f.name}`,
            isStatic: f.isStatic,
          });
        }
      }
      const methods = [];
      if (opts.showMethods) {
        if (opts.showCtors) for (const m of c.ctors) methods.push({ text: `${vis(m.visibility, false)}${c.name}(${fmtParams(m.params)})`, ret: '', isStatic: false, isAbstract: false });
        for (const m of c.methods) {
          if (!opts.showAccessors && isAccessor(m, c)) continue;
          const rt = type(m.returnType);
          methods.push({
            text: `${vis(m.visibility, false)}${m.name}(${fmtParams(m.params)})`,
            ret: rt && rt !== 'void' ? rt : '',
            isStatic: m.isStatic && !m.isAbstract,
            isAbstract: m.isAbstract,
          });
        }
      }
      return { c, id: c.id, name: c.name, typeParams: c.typeParams || '', stereotype, fields, methods };
    });

    let relations = result.relations.filter((r) => visSet.has(r.from) && visSet.has(r.to)
      && (r.type !== 'dependency' || opts.showDependencies));

    // Dependência redundante: A ..> T quando A ..> B (ou A guarda B) e B já guarda T como atributo.
    // Ex.: Main cria Pix só para entregar ao Menu, que guarda o Pix → basta Main ..> Menu.
    const hidden = [];
    if (!opts.allDependencies) {
      const structural = new Set(['composition', 'aggregation', 'association']);
      const holds = (b, t) => relations.some((x) => x.from === b && x.to === t && structural.has(x.type));
      relations = relations.filter((r) => {
        if (r.type !== 'dependency') return true;
        if (!r.passedTo) return true;
        const via = relations.find((x) => x.from === r.from && x.to !== r.to && x !== r
          && r.passedTo.includes(x.to)
          && (x.type === 'dependency' || structural.has(x.type)) && holds(x.to, r.to));
        if (via) { hidden.push({ rel: r, via: via.to }); return false; }
        return true;
      });
    }
    return { classes, relations, hidden, opts };
  }

  function toMermaid(result, opts) {
    const model = describe(result, opts);
    opts = model.opts;
    const lines = ['classDiagram'];
    if (opts.direction && opts.direction !== 'TB') lines.push('  direction ' + opts.direction);

    for (const k of model.classes) {
      const gen = k.typeParams ? '~' + mmType(k.typeParams).replace(/~/g, '') + '~' : '';
      const label = k.id !== k.name ? `["${k.name}"]` : '';
      const body = [];
      if (k.stereotype) body.push(`<<${k.stereotype}>>`);
      for (const f of k.fields) body.push(cleanMember(mmType(f.text) + (f.isStatic ? '$' : '')));
      for (const m of k.methods) {
        let s = mmType(m.text);
        if (m.ret) s += ' ' + mmType(m.ret);
        if (m.isAbstract) s += '*';
        else if (m.isStatic) s += '$';
        body.push(cleanMember(s));
      }
      if (body.length) {
        lines.push(`  class ${k.id}${gen}${label} {`);
        for (const b of body) lines.push('    ' + b);
        lines.push('  }');
      } else {
        lines.push(`  class ${k.id}${gen}${label}`);
      }
    }

    const arrows = { inheritance: '<|--', realization: '<|..', composition: '*--', aggregation: 'o--', association: '-->', dependency: '..>' };
    for (const r of model.relations) {
      let left = r.from.id;
      let right = r.to.id;
      if (opts.showMultiplicity && r.mult) {
        left = `${r.from.id} "${r.mult[0]}"`;
        right = `"${r.mult[1]}" ${r.to.id}`;
      }
      let line = `  ${left} ${arrows[r.type]} ${right}`;
      if (opts.showLabels && r.label) line += ` : ${r.label}`;
      lines.push(line);
    }
    return lines.join('\n');
  }

  const api = { parseFile, analyze, describe, toMermaid, stripJava };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.JavaUml = api;
})(typeof self !== 'undefined' ? self : this);
