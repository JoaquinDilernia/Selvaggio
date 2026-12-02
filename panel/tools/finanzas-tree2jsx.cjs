// Convierte el TREE del prototipo (Selvaggio_Tablero_Gastos_Prototipo.html) a JSX.
// node tree2jsx.cjs tree.json out.jsx logo.png
const fs = require('fs');
const [, , inFile, outFile, logoFile] = process.argv;
const TREE = JSON.parse(fs.readFileSync(inFile, 'utf8'));
// Un sc-for con as="v" taparía el prop v del componente: se renombra a "vv".
(function renombrar(nodes, dentro) {
  for (const n of nodes) {
    if (typeof n === 'string') continue;
    let aca = dentro;
    if (n.t === 'sc-for' && n.a.some((x) => x[0] === 'as' && x[1] === 'v')) { n.a = n.a.map((x) => (x[0] === 'as' ? ['as', 'vv'] : x)); aca = true; }
    if (aca) {
      n.a = n.a.map(([k, val]) => [k, typeof val === 'string' ? val.replace(/\{\{\s*v\./g, '{{vv.') : val]);
      n.c = (n.c || []).map((c) => (typeof c === 'string' ? c.replace(/\{\{\s*v\./g, '{{vv.') : c));
    }
    renombrar(n.c || [], aca);
  }
})(Array.isArray(TREE) ? TREE : [TREE], false);

const WHOLE = /^\{\{\s*([^}]+?)\s*\}\}$/;
const HOLE = /\{\{\s*([^}]+?)\s*\}\}/g;
const EV = { onclick: 'onClick', onsubmit: 'onSubmit', onfocus: 'onFocus', onblur: 'onBlur', onkeydown: 'onKeyDown', onmousedown: 'onMouseDown', onchange: 'onChange' };
const REN = { for: 'htmlFor', class: 'className', inputmode: 'inputMode', autocomplete: 'autoComplete', 'stroke-width': 'strokeWidth', 'stroke-linecap': 'strokeLinecap', 'stroke-linejoin': 'strokeLinejoin', viewBox: 'viewBox', tabindex: 'tabIndex' };
const VOID = new Set(['input', 'img', 'path', 'circle', 'br', 'hr']);

function expr(path, scope) {
  if (path === 'true' || path === 'false' || /^-?\d+(\.\d+)?$/.test(path)) return path;
  const parts = path.split('.');
  const head = parts[0] === '$index' ? '$index' : scope.has(parts[0]) ? parts[0] : `v.${parts[0]}`;
  return head + parts.slice(1).map((p) => `?.${p}`).join('');
}
function textExpr(str, scope) {
  // texto con huecos -> template literal
  const m = str.match(WHOLE);
  if (m) return `s(${expr(m[1], scope)})`;
  const tpl = str.replace(/[`\\]/g, (c) => '\\' + c).replace(/\$\{/g, '\\${').replace(HOLE, (_, e) => '${s(' + expr(e, scope) + ')}');
  return '`' + tpl + '`';
}
function styleObj(str) {
  const o = {};
  str.split(';').forEach((d) => {
    const i = d.indexOf(':');
    if (i < 0) return;
    const k = d.slice(0, i).trim(), val = d.slice(i + 1).trim();
    if (!k) return;
    const key = k.startsWith('--') ? k : k.replace(/-([a-z])/g, (_, c) => c.toUpperCase());
    o[key] = val;
  });
  return o;
}
const ind = (d) => '  '.repeat(d);
const jsText = (s) => s.replace(/[{}<>]/g, (c) => `{'${c}'}`);

function attrs(n, scope) {
  const out = [];
  const a = n.a || [];
  const has = (k) => a.some((x) => x[0] === k);
  const type = String((a.find((x) => x[0] === 'type') || [])[1] || '').toLowerCase();
  for (const [k, v] of a) {
    if (n.t === 'img' && k === 'src' && typeof v === 'string' && v.startsWith('data:')) { out.push('src={logo}'); continue; }
    const m = typeof v === 'string' ? v.match(WHOLE) : null;
    if (EV[k]) { out.push(`${EV[k]}={${m ? expr(m[1], scope) : 'undefined'}}`); continue; }
    if (k === 'style') {
      if (m || /\{\{/.test(v)) out.push(`style={css(${m ? expr(m[1], scope) : textExpr(v, scope)})}`);
      else out.push(`style={${JSON.stringify(styleObj(v))}}`);
      continue;
    }
    if (k === 'value' && ['input', 'select', 'textarea'].includes(n.t)) {
      if (type === 'file') continue;
      const e = m ? expr(m[1], scope) : JSON.stringify(v);
      out.push(`value={${e} ?? ''}`);
      if (!has('onchange')) out.push('readOnly');
      continue;
    }
    if (k === 'checked') { out.push(`checked={!!${m ? expr(m[1], scope) : v}}`); if (!has('onchange')) out.push('readOnly'); continue; }
    const name = REN[k] || k;
    if (v === true) { out.push(name); continue; }
    if (m) out.push(`${name}={${expr(m[1], scope)}}`);
    else if (typeof v === 'string' && /\{\{/.test(v)) out.push(`${name}={${textExpr(v, scope)}}`);
    else out.push(`${name}=${JSON.stringify(String(v))}`);
  }
  return out.length ? ' ' + out.join(' ') : '';
}

function gen(nodes, scope, d) {
  const lines = [];
  for (const n of nodes) {
    if (typeof n === 'string') {
      if (!n.trim()) { if (n.length) lines.push(ind(d) + "{' '}"); continue; }
      if (/\{\{/.test(n)) lines.push(ind(d) + '{' + textExpr(n, scope) + '}');
      else lines.push(ind(d) + '{' + JSON.stringify(n.replace(/\s+/g, ' ')) + '}');
      continue;
    }
    const get = (k) => (n.a.find((x) => x[0] === k) || [])[1];
    if (n.t === 'sc-if') {
      const v = get('value'); const m = String(v).match(WHOLE);
      const cond = m ? expr(m[1], scope) : JSON.stringify(v);
      lines.push(ind(d) + `{${cond} && (<>`);
      lines.push(...gen(n.c, scope, d + 1));
      lines.push(ind(d) + '</>)}');
      continue;
    }
    if (n.t === 'sc-for') {
      const l = get('list'); const as = get('as'); const m = String(l).match(WHOLE);
      const sc2 = new Set(scope); sc2.add(as);
      lines.push(ind(d) + `{(${m ? expr(m[1], scope) : '[]'} || []).map((${as}, $index) => (<Fragment key={$index}>`);
      lines.push(...gen(n.c, sc2, d + 1));
      lines.push(ind(d) + '</Fragment>))}');
      continue;
    }
    const at = attrs(n, scope);
    if (VOID.has(n.t) && !(n.c || []).length) { lines.push(ind(d) + `<${n.t}${at} />`); continue; }
    lines.push(ind(d) + `<${n.t}${at}>`);
    lines.push(...gen(n.c || [], scope, d + 1));
    lines.push(ind(d) + `</${n.t}>`);
  }
  return lines;
}

// logo
(function findLogo(nodes) {
  for (const n of nodes) {
    if (typeof n === 'string') continue;
    for (const [k, v] of n.a || []) if (n.t === 'img' && k === 'src' && typeof v === 'string' && v.startsWith('data:')) {
      fs.writeFileSync(logoFile, Buffer.from(v.split(',')[1], 'base64'));
    }
    findLogo(n.c || []);
  }
})(Array.isArray(TREE) ? TREE : [TREE]);

const body = gen(Array.isArray(TREE) ? TREE : [TREE], new Set(), 2).join('\n');
fs.writeFileSync(outFile, `// GENERADO desde el prototipo de Agus (Selvaggio_Tablero_Gastos_Prototipo.html,
// versión 28/11/2026) con tree2jsx. Mismo HTML y estilos que el prototipo;
// los valores (v) los arma logica.js.
import { Fragment } from 'react';
import logo from './logo-selvaggio.png';
import { css, s } from './proto-util';

export default function ProtoView({ v }) {
  return (
    <>
${body}
    </>
  );
}
`);
console.log('ok', body.split('\n').length, 'lines');
