// Prepara la foto del header de una difusión ANTES de subirla: WhatsApp sólo
// acepta JPG/PNG de hasta 5 MB y una foto de celular suele pesar 8-12 MB (o
// venir en HEIC/WebP). En ALTORANCHO esto lo hace sharp en el server; el
// server de Selvaggio no lo tiene, así que se achica acá con un canvas.

const MAX_BYTES = 5 * 1024 * 1024;
const OK_TYPES = new Set(['image/jpeg', 'image/png']);

function loadImage(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => { URL.revokeObjectURL(url); resolve(img); };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('No se pudo leer la imagen (probá con JPG o PNG)')); };
    img.src = url;
  });
}

function toBlob(canvas, quality) {
  return new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', quality));
}

export async function prepareHeaderImage(file) {
  if (!file) return null;
  // Ya sirve tal cual: no se recomprime (no se pierde calidad).
  if (OK_TYPES.has(file.type) && file.size <= MAX_BYTES) return file;
  const img = await loadImage(file);
  let width = Math.min(img.naturalWidth || img.width, 2000);
  let quality = 0.85;
  for (let attempt = 0; attempt < 6; attempt++) {
    const scale = width / (img.naturalWidth || img.width);
    const canvas = document.createElement('canvas');
    canvas.width = Math.round((img.naturalWidth || img.width) * scale);
    canvas.height = Math.round((img.naturalHeight || img.height) * scale);
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#fff'; // PNG con transparencia → fondo blanco en JPG
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    const blob = await toBlob(canvas, quality);
    if (blob && blob.size <= MAX_BYTES) {
      const name = (file.name || 'imagen').replace(/\.[^.]+$/, '') + '.jpg';
      return new File([blob], name, { type: 'image/jpeg' });
    }
    width = Math.round(width * 0.75);
    quality = Math.max(quality - 0.1, 0.5);
  }
  throw new Error('No se pudo achicar la imagen a menos de 5 MB');
}
