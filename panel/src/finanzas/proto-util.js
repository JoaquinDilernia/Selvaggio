// Ayudas para ProtoView (el HTML del prototipo pasado a JSX).

const cache = new Map();

/** "height: 44px; border-radius: 8px" → { height: '44px', borderRadius: '8px' } (memoizado). */
export function css(str) {
  if (!str) return undefined;
  if (typeof str === 'object') return str;
  let o = cache.get(str);
  if (o) return o;
  o = {};
  for (const d of str.split(';')) {
    const i = d.indexOf(':');
    if (i < 0) continue;
    const k = d.slice(0, i).trim();
    if (!k) continue;
    o[k.startsWith('--') ? k : k.replace(/-([a-z])/g, (_, c) => c.toUpperCase())] = d.slice(i + 1).trim();
  }
  if (cache.size > 5000) cache.clear();
  cache.set(str, o);
  return o;
}

/** Texto de un hueco {{x}}: null/false no muestran nada (igual que el prototipo). */
export const s = (x) => (x == null || x === false ? '' : String(x));
