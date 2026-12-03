/*
 * Testes do leitor: cada pasta em tests/casos tem código Java e um esperado.txt
 * escrito à mão (uma relação por linha). Falha se faltar, sobrar ou divergir qualquer relação.
 *   node tests/run.js
 */
'use strict';
const fs = require('fs');
const path = require('path');
const J = require(path.join(__dirname, '..', 'parser.js'));

const NOMES = { inheritance: 'herança', realization: 'realização', composition: 'composição', aggregation: 'agregação', association: 'associação', dependency: 'dependência' };

function linha(r) {
  // herança/realização: escrito filho -> pai, como se lê na UML
  const heranca = r.type === 'inheritance' || r.type === 'realization';
  const parts = [NOMES[r.type], heranca ? r.to.name : r.from.name, '->', heranca ? r.from.name : r.to.name];
  if (r.mult) parts.push(r.mult.join(':'));
  if (r.label) parts.push(r.label);
  if (r.check) parts.push('CONFERIR');
  return parts.join(' ');
}

function lerPasta(dir) {
  const files = [];
  (function walk(d) {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const p = path.join(d, e.name);
      if (e.isDirectory()) walk(p);
      else if (e.name.endsWith('.java')) files.push({ name: path.relative(dir, p), content: fs.readFileSync(p, 'utf8') });
    }
  })(dir);
  return files;
}

const casosDir = path.join(__dirname, 'casos');
let falhas = 0;
for (const caso of fs.readdirSync(casosDir).sort()) {
  const dir = path.join(casosDir, caso);
  const esperadoFile = path.join(dir, 'esperado.txt');
  if (!fs.existsSync(esperadoFile)) continue;
  const esperado = fs.readFileSync(esperadoFile, 'utf8').split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  let obtido;
  try {
    const result = J.analyze(lerPasta(dir));
    obtido = J.describe(result).relations.map(linha);
    J.toMermaid(result);
  } catch (e) {
    falhas++;
    console.log(`FALHOU ${caso}: erro ${e.stack}`);
    continue;
  }
  const faltando = esperado.filter((l) => !obtido.includes(l));
  const sobrando = obtido.filter((l) => !esperado.includes(l));
  if (faltando.length || sobrando.length) {
    falhas++;
    console.log(`FALHOU ${caso}`);
    for (const l of faltando) console.log('   esperado e não veio: ' + l);
    for (const l of sobrando) console.log('   veio e não devia:    ' + l);
  } else {
    console.log(`ok     ${caso} (${obtido.length} relações)`);
  }
}
console.log(falhas ? `\n${falhas} caso(s) com erro` : '\nTodos os casos passaram');
process.exit(falhas ? 1 : 0);
