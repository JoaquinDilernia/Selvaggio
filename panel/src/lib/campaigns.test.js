import { describe, it, expect } from 'vitest';
import {
  slugTemplateName, renderPreview, estimateCost, formatUsd, formatArs,
  campaignProgress, progressText, daysWarning, formatNextAt,
} from './campaigns';

describe('composer', () => {
  it('slugTemplateName', () => {
    expect(slugTemplateName('Aniversario Diciembre!', new Date(2026, 11, 16))).toBe('aniversario_diciembre_1216');
    expect(slugTemplateName('', new Date(2026, 0, 2))).toBe('difusion_0102');
  });
  it('renderPreview con el nombre del primer contacto', () => {
    expect(renderPreview('Hola {{primer_nombre}} ({{nombre}}) {{link}}', 'Ana María')).toBe('Hola Ana (Ana María) https://selvaggio.com.ar');
    expect(renderPreview('Hola {{otro}}')).toBe('Hola {{otro}}');
  });
});

describe('costo', () => {
  it('estima con la tarifa de la categoría', () => {
    expect(estimateCost({ count: 200, category: 'MARKETING', pricing: { marketing: 0.0618, arsRate: 1000 } })).toEqual({ rate: 0.0618, usd: 12.36, ars: 12360 });
    expect(estimateCost({ count: 10, category: 'UTILITY', pricing: { marketing: 1 } })).toEqual({ missingRate: true });
    expect(formatUsd(12.36)).toBe('USD 12,36');
    expect(formatArs(12360)).toBe('$ 12.360');
  });
});

describe('tandas', () => {
  const now = new Date(2026, 11, 16, 20, 0);
  it('progreso: campañas viejas sin queued cuentan todo como enviado', () => {
    expect(campaignProgress({ stats: { total: 935, sent: 935 } })).toEqual({ total: 935, done: 935, queued: 0 });
    expect(campaignProgress({ stats: { total: 935, queued: 735 } })).toEqual({ total: 935, done: 200, queued: 735 });
  });
  it('texto de progreso con la hora de la siguiente tanda', () => {
    const c = { status: 'waiting_limit', resumeAt: new Date(2026, 11, 16, 21, 30), stats: { total: 935, queued: 735 } };
    expect(progressText(c, now)).toBe('Enviados 200 de 935 — siguiente tanda a las 21:30');
    expect(progressText({ ...c, resumeAt: new Date(2026, 11, 17, 19, 5) }, now)).toBe('Enviados 200 de 935 — siguiente tanda mañana a las 19:05');
    expect(progressText({ status: 'sent', stats: { total: 5 } }, now)).toBeNull();
    expect(progressText({ status: 'draft', stats: { total: 0 } }, now)).toBeNull();
  });
  it('formatNextAt acepta Timestamps serializados', () => {
    expect(formatNextAt({ _seconds: new Date(2026, 11, 20, 9, 0).getTime() / 1000 }, now)).toBe('el 20/12 a las 09:00');
    expect(formatNextAt(null, now)).toBeNull();
  });
  it('aviso de días cuando el segmento supera el límite diario', () => {
    expect(daysWarning(935, 200)).toBe('Se va a mandar en 5 días (200 por día) para no pasar el límite de Meta.');
    expect(daysWarning(200, 200)).toBeNull();
    expect(daysWarning(201, undefined)).toMatch(/2 días \(200 por día\)/);
  });
});
