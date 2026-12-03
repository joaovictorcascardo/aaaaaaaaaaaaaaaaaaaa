/*
 * Gera um arquivo .drawio (diagrams.net) editável a partir do modelo do parser.
 * Cada classe vira um bloco UML (nome / atributos / métodos) e cada relação uma seta
 * com o símbolo certo e a cardinalidade. Posições e cores vêm do desenho do Mermaid
 * (mesmo arranjo do PNG); sem posições, usa uma grade simples.
 */
'use strict';

const ROW = 20;        // altura de uma linha de atributo/método
const PAD = 8;         // respiro dentro de cada compartimento
const FONT = 13;

const PALETTE = [
  ['#f0fdf4', '#4ade80'], ['#fefce8', '#facc15'], ['#f0fdfa', '#2dd4bf'], ['#f7fee7', '#a3e635'],
  ['#fdf4ff', '#e879f9'], ['#f5f3ff', '#a78bfa'], ['#fef2f2', '#f87171'], ['#ecfeff', '#22d3ee'],
  ['#eef2ff', '#818cf8'], ['#fff7ed', '#fb923c'],
];

function esc(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

// texto HTML dentro do atributo value (é escapado de novo ao entrar no XML)
function html(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function toHex(css) {
  const m = /rgba?\((\d+),\s*(\d+),\s*(\d+)/.exec(css || '');
  if (!m) return /^#[0-9a-f]{3,8}$/i.test(css || '') ? css : null;
  return '#' + [m[1], m[2], m[3]].map((n) => Number(n).toString(16).padStart(2, '0')).join('');
}

function memberLine(m, isMethod) {
  let t = html(m.text);
  if (isMethod && m.ret) t += ': ' + html(m.ret);
  if (m.isStatic) t = `<u>${t}</u>`;
  if (isMethod && m.isAbstract) t = `<i>${t}</i>`;
  return t;
}

// Reduz o traçado amostrado do Mermaid aos cantos retos (trechos horizontais/verticais).
function corners(pts) {
  const runs = [];
  for (let i = 1; i < pts.length; i++) {
    const dx = pts[i][0] - pts[i - 1][0];
    const dy = pts[i][1] - pts[i - 1][1];
    const len = Math.hypot(dx, dy);
    if (len < 0.01) continue;
    const o = Math.abs(dx) >= Math.abs(dy) ? 'H' : 'V';
    const last = runs[runs.length - 1];
    if (last && last.o === o) { last.len += len; last.pts.push(pts[i]); }
    else runs.push({ o, len, pts: [pts[i - 1], pts[i]] });
  }
  // descarta os arcos das curvas (trechos curtos) e junta trechos iguais vizinhos
  const kept = [];
  runs.forEach((r, i) => {
    if (r.len < 8 && i !== 0 && i !== runs.length - 1) return;
    const last = kept[kept.length - 1];
    if (last && last.o === r.o) { last.len += r.len; last.pts.push(...r.pts); } else kept.push({ ...r, pts: [...r.pts] });
  });
  const med = (arr) => { const a = [...arr].sort((x, y) => x - y); return a[Math.floor(a.length / 2)]; };
  for (const r of kept) r.at = r.o === 'H' ? med(r.pts.map((p) => p[1])) : med(r.pts.map((p) => p[0]));
  const out = [];
  for (let i = 1; i < kept.length; i++) {
    const a = kept[i - 1];
    const b = kept[i];
    out.push(a.o === 'H' ? [b.at, a.at] : [a.at, b.at]);
  }
  return out;
}

const clamp01 = (v) => Math.max(0, Math.min(1, v));

function toDrawio(model, geometry, opts) {
  opts = Object.assign({ noColor: false, name: 'Diagrama UML' }, opts || {});
  const nodesGeo = (geometry && geometry.nodes) || {};
  const edgesGeo = (geometry && geometry.edges) || [];
  const boxOf = new Map();
  const cells = [];
  let n = 0;
  const id = () => 'u' + (++n);
  const cellOf = new Map();

  // grade simples se não houver posições do Mermaid
  const cols = Math.ceil(Math.sqrt(model.classes.length || 1));

  model.classes.forEach((k, i) => {
    const g = nodesGeo[k.id] || {};
    const header = k.stereotype ? 44 : 30;
    const fieldsH = Math.max(1, k.fields.length) * ROW + PAD;
    const methodsH = Math.max(1, k.methods.length) * ROW + PAD;
    const longest = Math.max(
      k.name.length + 4,
      ...k.fields.map((f) => f.text.length),
      ...k.methods.map((m) => m.text.length + (m.ret ? m.ret.length + 2 : 0)),
    );
    const w = Math.round(Math.max(g.w || 0, longest * 7.4 + 24, 140));
    const h = Math.round(Math.max(header + fieldsH + 8 + methodsH, g.h || 0));
    const methodsFit = h - header - fieldsH - 8;
    const x = Math.round(g.x != null ? g.x : 40 + (i % cols) * 320);
    const y = Math.round(g.y != null ? g.y : 40 + Math.floor(i / cols) * 320);

    let fill = '#ffffff';
    let stroke = '#1f2937';
    if (!opts.noColor) {
      fill = toHex(g.fill) || PALETTE[i % PALETTE.length][0];
      stroke = toHex(g.stroke) || PALETTE[i % PALETTE.length][1];
      if (fill === '#000000' || fill === 'none') fill = PALETTE[i % PALETTE.length][0];
    }

    const title = k.stereotype
      ? `«${html(k.stereotype)}»<br><b>${html(k.name)}${k.typeParams ? '&lt;' + html(k.typeParams) + '&gt;' : ''}</b>`
      : `<b>${html(k.name)}${k.typeParams ? '&lt;' + html(k.typeParams) + '&gt;' : ''}</b>`;
    const cid = id();
    cellOf.set(k.c, cid);
    boxOf.set(k.c, { x, y, w, h, gx: g.x, gy: g.y, gw: g.w, gh: g.h });
    cells.push(`<mxCell id="${cid}" value="${esc(title)}" style="swimlane;fontStyle=0;align=center;verticalAlign=top;childLayout=stackLayout;horizontal=1;startSize=${header};horizontalStack=0;resizeParent=1;resizeParentMax=0;resizeLast=0;collapsible=0;marginBottom=0;whiteSpace=wrap;html=1;fontSize=${FONT + 1};fillColor=${fill};strokeColor=${stroke};strokeWidth=2;swimlaneFillColor=${fill};rounded=0;" vertex="1" parent="1"><mxGeometry x="${x}" y="${y}" width="${w}" height="${h}" as="geometry"/></mxCell>`);

    const textStyle = `text;strokeColor=none;fillColor=none;align=left;verticalAlign=top;spacingLeft=8;spacingRight=4;spacingTop=2;overflow=hidden;rotatable=0;points=[[0,0.5],[1,0.5]];portConstraint=eastwest;whiteSpace=wrap;html=1;fontSize=${FONT};`;
    const fieldsHtml = k.fields.map((f) => memberLine(f, false)).join('<br>');
    cells.push(`<mxCell id="${id()}" value="${esc(fieldsHtml)}" style="${textStyle}" vertex="1" parent="${cid}"><mxGeometry y="${header}" width="${w}" height="${fieldsH}" as="geometry"/></mxCell>`);
    cells.push(`<mxCell id="${id()}" value="" style="line;strokeWidth=2;fillColor=none;align=left;verticalAlign=middle;spacingTop=-1;spacingLeft=3;spacingRight=3;rotatable=0;labelPosition=right;points=[];portConstraint=eastwest;strokeColor=${stroke};" vertex="1" parent="${cid}"><mxGeometry y="${header + fieldsH}" width="${w}" height="8" as="geometry"/></mxCell>`);
    const methodsHtml = k.methods.map((m) => memberLine(m, true)).join('<br>');
    cells.push(`<mxCell id="${id()}" value="${esc(methodsHtml)}" style="${textStyle}" vertex="1" parent="${cid}"><mxGeometry y="${header + fieldsH + 8}" width="${w}" height="${methodsFit}" as="geometry"/></mxCell>`);
  });

  const base = 'edgeStyle=orthogonalEdgeStyle;rounded=0;orthogonalLoop=1;jettySize=auto;html=1;strokeWidth=1.5;strokeColor=#1f2937;fontSize=12;labelBackgroundColor=#ffffff;';
  const styles = {
    inheritance: 'endArrow=block;endFill=0;endSize=14;',
    realization: 'endArrow=block;endFill=0;endSize=14;dashed=1;',
    composition: 'startArrow=diamondThin;startFill=1;startSize=18;endArrow=none;',
    aggregation: 'startArrow=diamondThin;startFill=0;startSize=18;endArrow=none;',
    association: 'endArrow=open;endFill=0;endSize=12;',
    dependency: 'endArrow=open;endFill=0;endSize=12;dashed=1;',
  };

  model.relations.forEach((r, idx) => {
    // herança/realização: seta sai do filho e aponta para o pai
    const parentFirst = r.type === 'inheritance' || r.type === 'realization';
    const sc = parentFirst ? r.to : r.from;
    const tc = parentFirst ? r.from : r.to;
    const src = cellOf.get(sc);
    const dst = cellOf.get(tc);
    if (!src || !dst) return;
    const eid = id();
    const label = model.opts.showLabels && r.label ? r.label : '';

    // mesmo traçado do PNG: pontos de saída/entrada + cantos
    let route = '';
    let points = '';
    let sideA = 'bottom';
    let sideB = 'top';
    const ge = edgesGeo.find((e) => e.id.endsWith('_' + (idx + 1))) || edgesGeo[idx];
    const bs = boxOf.get(sc);
    const bt = boxOf.get(tc);
    if (ge && ge.pts && ge.pts.length > 1 && bs && bt && bs.gw && bt.gw) {
      // o Mermaid desenha do lado esquerdo da relação (pai, na herança) para o direito
      const pts = ge.pts;
      const p0 = parentFirst ? pts[pts.length - 1] : pts[0];
      const p1 = parentFirst ? pts[0] : pts[pts.length - 1];
      const ex = clamp01((p0[0] - bs.gx) / bs.gw);
      const ey = clamp01((p0[1] - bs.gy) / bs.gh);
      const nx = clamp01((p1[0] - bt.gx) / bt.gw);
      const ny = clamp01((p1[1] - bt.gy) / bt.gh);
      const snap = (v) => (v < 0.04 ? 0 : v > 0.96 ? 1 : Math.round(v * 1000) / 1000);
      route = `exitX=${snap(ex)};exitY=${snap(ey)};exitDx=0;exitDy=0;exitPerimeter=0;entryX=${snap(nx)};entryY=${snap(ny)};entryDx=0;entryDy=0;entryPerimeter=0;`;
      const side = (x, y) => (y === 0 ? 'top' : y === 1 ? 'bottom' : x === 0 ? 'left' : 'right');
      sideA = side(snap(ex), snap(ey));
      sideB = side(snap(nx), snap(ny));
      let cs = corners(pts);
      if (parentFirst) cs = cs.reverse();
      if (cs.length) points = '<Array as="points">' + cs.map((c) => `<mxPoint x="${Math.round(c[0])}" y="${Math.round(c[1])}"/>`).join('') + '</Array>';
    }
    cells.push(`<mxCell id="${eid}" value="${esc(label)}" style="${base}${styles[r.type]}${route}" edge="1" parent="1" source="${src}" target="${dst}"><mxGeometry relative="1" as="geometry">${points}</mxGeometry></mxCell>`);
    if (model.opts.showMultiplicity && r.mult && r.type !== 'inheritance' && r.type !== 'realization') {
      // herança não tem cardinalidade, então a ponta "de" é sempre a origem da seta
      const [a, b] = r.mult;
      // fora da caixa, ao lado da linha, conforme o lado por onde a seta sai/entra
      const off = { bottom: [10, 14], top: [10, -14], left: [-14, -10], right: [14, -10] };
      const lbl = (v, pos, sd) => `<mxCell id="${id()}" value="${esc(v)}" style="edgeLabel;resizable=0;html=1;align=center;verticalAlign=middle;fontSize=13;fontStyle=1;labelBackgroundColor=none;" vertex="1" connectable="0" parent="${eid}"><mxGeometry x="${pos}" relative="1" as="geometry"><mxPoint x="${off[sd][0]}" y="${off[sd][1]}" as="offset"/></mxGeometry></mxCell>`;
      cells.push(lbl(a, -1, sideA));
      cells.push(lbl(b, 1, sideB));
    }
  });

  return '<?xml version="1.0" encoding="UTF-8"?>\n'
    + `<mxfile host="java-uml" type="device"><diagram id="uml" name="${esc(opts.name)}">`
    + '<mxGraphModel dx="1400" dy="900" grid="1" gridSize="10" guides="1" tooltips="1" connect="1" arrows="1" fold="1" page="0" pageScale="1" math="0" shadow="0">'
    + '<root><mxCell id="0"/><mxCell id="1" parent="0"/>'
    + cells.join('')
    + '</root></mxGraphModel></diagram></mxfile>\n';
}

module.exports = { toDrawio };
