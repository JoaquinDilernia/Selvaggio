// Contenido de la web v2 editable desde el admin (Contenido web → Web nueva), 6/12.
// Vive en selvaggio_configuracion/web_v2. Lo que no está cargado sale de DEFAULTS
// (lo que mostraba la web hasta ahora). Puro: sin Firestore, para testear.

import { CATALOGO_TEXTOS } from './textosWeb.js';

export const DOC_WEB_V2 = 'web_v2';

export const DEFAULTS = {
  "platos": [
    {
      "nombre": "Burrata, pesto y limón",
      "vaCon": "Sauvignon Blanc",
      "imagen": "/assets/d-burrata.jpg",
      "alt": "Burrata con pesto, albahaca y ralladura de limón"
    },
    {
      "nombre": "Brie con peras asadas",
      "vaCon": "Chardonnay",
      "imagen": "/assets/d-brie.jpg",
      "alt": "Brie con peras asadas, nueces y queso rallado"
    },
    {
      "nombre": "Salmón, alcaparras y lima",
      "vaCon": "Rosé de Malbec",
      "imagen": "/assets/d-salmon.jpg",
      "alt": "Salmón ahumado con crema, alcaparras y lima"
    },
    {
      "nombre": "Azul, panal y naranja",
      "vaCon": "Cosecha Tardía",
      "imagen": "/assets/d-azul.jpg",
      "alt": "Queso azul con panal de miel y gajos de naranja"
    },
    {
      "nombre": "Brie con uvas asadas",
      "vaCon": "Pinot Noir",
      "imagen": "/assets/d-uvas.jpg",
      "alt": "Brie con uvas asadas y hierbas"
    },
    {
      "nombre": "Anchoas y manteca",
      "vaCon": "Espumante Extra Brut",
      "imagen": "/assets/d-anchoas.jpg",
      "alt": "Anchoas con manteca y lima"
    },
    {
      "nombre": "Crudo, dátiles y rosas",
      "vaCon": "Malbec",
      "imagen": "/assets/d-crudo.jpg",
      "alt": "Jamón crudo con dátiles, pétalos de rosa y menta"
    },
    {
      "nombre": "Frutillas y queso fresco",
      "vaCon": "Espumante Rosé",
      "imagen": "/assets/d-frutillas.jpg",
      "alt": "Frutillas con queso fresco, hierbas y pétalos"
    }
  ],
  "maridajes": [
    {
      "nombre": "Malbec",
      "color": "#5A0F2E",
      "tipo": "Tinto",
      "descripcion": "Frutado, intenso y amable. El clásico argentino.",
      "productos": [
        "Jamón crudo reserva",
        "Salame con avellanas",
        "Queso Lincoln"
      ],
      "tip": "Servilo a 16–18°: un poco más fresco de lo que pensás.",
      "dato": "Viene de Cahors, en Francia, pero encontró su casa en Mendoza."
    },
    {
      "nombre": "Cabernet Franc",
      "color": "#4A1030",
      "tipo": "Tinto",
      "descripcion": "Especiado y con notas herbales. Elegante y fresco.",
      "productos": [
        "Porcheta",
        "Pimientos sweet & sour",
        "Queso Romano"
      ],
      "tip": "Sus notas herbales se llevan perfecto con vegetales asados y conservas.",
      "dato": "Es uno de los padres del Cabernet Sauvignon."
    },
    {
      "nombre": "Pinot Noir",
      "color": "#8A2340",
      "tipo": "Tinto liviano",
      "descripcion": "Delicado, frutos rojos, poco tanino.",
      "productos": [
        "Brie",
        "Mortadella con pistacho",
        "Trucha"
      ],
      "tip": "Como es liviano, va con todo lo suave: no lo tapes con sabores muy fuertes.",
      "dato": "Es una de las uvas más difíciles de cultivar del mundo."
    },
    {
      "nombre": "Criolla",
      "color": "#A8394E",
      "tipo": "Tinto liviano",
      "descripcion": "Ligera, frutal y muy fácil de tomar.",
      "productos": [
        "Asadito argentino",
        "Aceitunas Magna",
        "Pepperoni"
      ],
      "tip": "Probala un poco fresca, ideal para empezar la noche.",
      "dato": "Desciende de las primeras vides que llegaron a América con los españoles."
    },
    {
      "nombre": "Rosé",
      "color": "#D98A8A",
      "tipo": "Rosado",
      "descripcion": "Fresco, frutado y con buena acidez.",
      "productos": [
        "Burratina",
        "Tomatitos & oliva",
        "Prosciutto cotto"
      ],
      "tip": "Bien frío, entre 8 y 10°. Es el comodín de la picada.",
      "dato": "El color sale del contacto corto con la piel de uvas tintas."
    },
    {
      "nombre": "Torrontés",
      "color": "#E3C76A",
      "tipo": "Blanco",
      "descripcion": "Aromático, floral y seco.",
      "productos": [
        "Cebollitas al torrontés",
        "Queso Azul",
        "Berenjenas antipasto"
      ],
      "tip": "Su perfume floral equilibra los quesos intensos.",
      "dato": "Es la cepa blanca emblema de Argentina."
    },
    {
      "nombre": "Sauvignon Blanc",
      "color": "#D9D38A",
      "tipo": "Blanco",
      "descripcion": "Cítrico, herbal y con mucha frescura.",
      "productos": [
        "Anchoítas",
        "Aceitunas Magna",
        "Burratina"
      ],
      "tip": "Su acidez corta la sal: ideal con conservas de mar.",
      "dato": "Su nombre viene de sauvage, salvaje en francés."
    },
    {
      "nombre": "Espumante",
      "color": "#E8DDB0",
      "tipo": "Burbujas",
      "descripcion": "Burbujas finas, fresco y festivo.",
      "productos": [
        "Grana Padano",
        "Jamón ibérico",
        "Anchoítas"
      ],
      "tip": "Las burbujas limpian el paladar: van con todo lo salado.",
      "dato": "No es solo para brindar: es de los vinos más versátiles en la mesa."
    }
  ],
  "contacto": {
    "direccion": "Av. Fondo de la Legua 59\nLas Lomas de San Isidro",
    "mapsUrl": "https://www.google.com/maps/search/?api=1&query=Selvaggio+Av.+Fondo+de+la+Legua+59+San+Isidro",
    "horarios": "Martes a domingo\ndesde las 18 hs",
    "whatsapp": "5491166864692",
    "instagram": "https://www.instagram.com/explore/search/keyword/?q=selvaggio%20san%20isidro",
    "bajada": "Wine bar · Las Lomas de San Isidro"
  }
};

const txt = (v, max = 400) => String(v ?? '').trim().slice(0, max);
const HTTPS = /^https:\/\//;
const esUrl = (u) => HTTPS.test(u) || u.startsWith('/assets/');
const COLOR = /^#[0-9a-f]{6}$/i;
// Sugerencias para el admin (el tipo es texto libre: "Tinto liviano", "Burbujas").
export const TIPOS_VINO = ['Tinto', 'Tinto liviano', 'Blanco', 'Rosado', 'Burbujas'];

export function normalizarPlatos(lista) {
  if (!Array.isArray(lista)) return null;
  return lista.map((p) => ({
    nombre: txt(p?.nombre, 80), vaCon: txt(p?.vaCon, 60),
    imagen: esUrl(txt(p?.imagen, 1000)) ? txt(p?.imagen, 1000) : '', alt: txt(p?.alt, 160),
  })).filter((p) => p.nombre && p.imagen).slice(0, 24);
}

export function normalizarMaridajes(lista) {
  if (!Array.isArray(lista)) return null;
  return lista.map((m) => ({
    nombre: txt(m?.nombre, 40), color: COLOR.test(m?.color) ? m.color : '#5A0F2E',
    tipo: txt(m?.tipo, 30) || 'Tinto', descripcion: txt(m?.descripcion, 200),
    productos: (Array.isArray(m?.productos) ? m.productos : []).map((x) => txt(x, 60)).filter(Boolean).slice(0, 3),
    tip: txt(m?.tip, 200), dato: txt(m?.dato, 200),
  })).filter((m) => m.nombre).slice(0, 12);
}

export function normalizarContacto(c) {
  if (!c || typeof c !== 'object') return null;
  const out = {};
  for (const k of Object.keys(DEFAULTS.contacto)) {
    const v = txt(c[k], 300);
    if (!v) continue;
    if ((k === 'mapsUrl' || k === 'instagram') && !HTTPS.test(v)) continue;
    if (k === 'whatsapp') { const d = v.replace(/\D/g, ''); if (d.length >= 10) out[k] = d; continue; }
    out[k] = v;
  }
  return out;
}

const CLAVES_TEXTO = new Map(CATALOGO_TEXTOS.map((x) => [x.k, x]));

/** Textos cargados en el admin: solo claves conocidas y no vacíos (vacío = el del diseño). */
export function normalizarTextos(t) {
  if (!t || typeof t !== 'object') return {};
  const out = {};
  for (const [k, v] of Object.entries(t)) {
    const item = CLAVES_TEXTO.get(k);
    const s = txt(v, 400);
    if (item && s && s !== item.d) out[k] = s;
  }
  return out;
}

/** Contenido final: lo cargado en el admin y, donde no hay nada, lo de siempre. */
export function resolverContenido(data, carta) {
  const platos = normalizarPlatos(data?.platos);
  const maridajes = normalizarMaridajes(data?.maridajes);
  return {
    platos: platos?.length ? platos : DEFAULTS.platos,
    maridajes: maridajes?.length ? maridajes : DEFAULTS.maridajes,
    contacto: { ...DEFAULTS.contacto, ...(normalizarContacto(data?.contacto) || {}) },
    textos: normalizarTextos(data?.textos),
    carta: carta?.url && !carta.eliminada && HTTPS.test(carta.url) && data?.cartaVisible !== false
      ? { url: carta.url, nombre: txt(carta.nombre, 120) } : null,
  };
}
