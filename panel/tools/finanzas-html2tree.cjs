// HTML de la plantilla DC (TEMPLATE) -> árbol {t,a,c} que entiende tree2jsx.cjs
const fs = require('fs');
const [, , inF, outF] = process.argv;
let src = fs.readFileSync(inF, 'utf8').replace(/<helmet>[\s\S]*?<\/helmet>/, '').replace(/<!--[\s\S]*?-->/g, '');
const VOID = new Set(['input', 'img', 'br', 'hr', 'meta', 'link', 'path', 'circle', 'line', 'rect', 'polyline']);
const ent = (s) => s.replace(/&(amp|lt|gt|quot|#39|nbsp|middot|times|rarr|larr);/g, (m, e) => ({ amp: '&', lt: '<', gt: '>', quot: '"', '#39': "'", nbsp: '\u00a0', middot: '·', times: '×', rarr: '→', larr: '←' })[e]);
const root = { t: 'root', a: [], c: [] }; const st = [root]; let i = 0;
while (i < src.length) {
  if (src[i] === '<') {
    if (src[i + 1] === '/') { const j = src.indexOf('>', i); const name = src.slice(i + 2, j).trim(); if (VOID.has(name)) { i = j + 1; continue; } const top = st.pop(); if (top.t !== name) throw new Error(`cierre ${name} vs ${top.t} @${i}`); i = j + 1; continue; }
    const m = /^<([a-zA-Z][\w-]*)/.exec(src.slice(i, i + 60)); let j = i + m[0].length; const n = { t: m[1], a: [], c: [] };
    for (;;) {
      while (/\s/.test(src[j])) j++;
      if (src[j] === '>') { j++; break; }
      if (src[j] === '/' && src[j + 1] === '>') { j += 2; n.self = true; break; }
      const am = /^([^\s=>\/]+)/.exec(src.slice(j, j + 80)); j += am[0].length; let val = '';
      if (src[j] === '=') { j++; const q = src[j]; if (q === '"' || q === "'") { const e = src.indexOf(q, j + 1); val = src.slice(j + 1, e); j = e + 1; } else { const vm = /^[^\s>]+/.exec(src.slice(j)); val = vm[0]; j += val.length; } }
      const nm = /^on[A-Z]/.test(am[1]) ? am[1].toLowerCase() : am[1];
      n.a.push([nm, val === "" && /^(required|disabled|multiple|selected|checked|autofocus)$/.test(nm) ? true : ent(val)]);
    }
    st[st.length - 1].c.push(n); i = j;
    if (!n.self && !VOID.has(n.t)) st.push(n);
    delete n.self;
  } else { const j = src.indexOf('<', i); const raw = src.slice(i, j < 0 ? src.length : j); i = j < 0 ? src.length : j; const tx = ent(raw.replace(/\s+/g, ' ')); if (tx.trim() || (raw.length && !raw.includes(String.fromCharCode(10)))) st[st.length - 1].c.push(tx.trim() === tx ? tx : tx.replace(/^ +| +$/g, (s) => s)); }
}
let top = root.c; if (top.length === 1 && top[0].t === 'x-dc') top = top[0].c;
const strip = (ns) => ns.map((n) => (typeof n === 'string' ? n : { ...n, a: n.a.filter(([k]) => !k.startsWith('hint-')), c: strip(n.c) }));
fs.writeFileSync(outF, JSON.stringify(strip(top).length === 1 ? strip(top)[0] : strip(top)));
console.log('ok', st.length);
