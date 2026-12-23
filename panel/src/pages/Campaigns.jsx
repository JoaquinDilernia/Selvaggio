import { useCallback, useEffect, useRef, useState } from 'react';
import { authFetch, BASE_URL } from '../lib/api';
import styles from './Campaigns.module.css';
import TemplateComposer, { EMPTY_COMPOSER, IMAGE_SIZE_HINT, HeaderImageInput } from '../components/Campaigns/TemplateComposer';
import WhatsAppPreview from '../components/Campaigns/WhatsAppPreview';
import CostEstimate from '../components/Campaigns/CostEstimate';
import { renderPreview, STATUS_LABEL, IN_PROGRESS, progressText, campaignProgress, daysWarning, formatNextAt } from '../lib/campaigns';

const STATUS_CLASS = {
  pending_template: 'statusSending', template_rejected: 'statusRejected', draft: 'statusDraft',
  sending: 'statusSending', waiting_limit: 'statusWaiting', paused_meta: 'statusRejected', paused: 'statusWaiting', sent: 'statusSent',
};
const EMPTY_SEGMENT = { q: '', channel: '', tags: [], excludeRecentChatHours: '', excludeBroadcastDays: '', randomLimit: '' };
const DEFAULT_FORM = { name: '', mode: 'existing', templateId: '', targetUrl: '', segment: { ...EMPTY_SEGMENT } };
const DELETABLE = new Set(['draft', 'pending_template', 'template_rejected']);

function formatDate(ts) {
  if (!ts) return '—';
  try {
    const d = ts._seconds ? new Date(ts._seconds * 1000) : new Date(ts);
    return d.toLocaleString('es-AR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
  } catch { return '—'; }
}

async function readJson(res) {
  return res.json().catch(() => ({ error: `HTTP ${res.status}` }));
}

export default function Campaigns() {
  const [campaigns, setCampaigns] = useState([]);
  const [templates, setTemplates] = useState([]);
  const [allTags, setAllTags] = useState([]);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState(null);
  const [params, setParams] = useState([]);
  const [preview, setPreview] = useState(null);
  const [previewing, setPreviewing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [detail, setDetail] = useState(null); // { campaign, sends, errorBreakdown, progress, quota }
  const [busy, setBusy] = useState(''); // acción en curso del detalle
  const pollRef = useRef(null);
  const [composer, setComposer] = useState(EMPTY_COMPOSER);
  const [imageFile, setImageFile] = useState(null); // para plantillas aprobadas con header IMAGE
  const [pricing, setPricing] = useState(null);
  const [testPhones, setTestPhones] = useState('');
  const [testing, setTesting] = useState(false);
  const [testResults, setTestResults] = useState(null);
  const [canUseButton, setCanUseButton] = useState(null); // null = todavía no respondió /meta-info
  const [dailyLimit, setDailyLimit] = useState(200);
  const [imagePreviewUrl, setImagePreviewUrl] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [campRes, tplRes, tagsRes, cfgRes, infoRes] = await Promise.all([
        authFetch(BASE_URL + '/api/campaigns'),
        authFetch(BASE_URL + '/api/templates'),
        authFetch(BASE_URL + '/api/customers/tags'),
        authFetch(BASE_URL + '/api/config'),
        authFetch(BASE_URL + '/api/campaigns/meta-info'),
      ]);
      if (campRes.ok) setCampaigns((await campRes.json()).campaigns ?? []);
      // /api/templates devuelve un array plano (mismo endpoint que usa
      // Conversations.jsx) — sólo sirven las que Meta ya aprobó.
      if (tplRes.ok) setTemplates((await tplRes.json()).filter(t => t.metaStatus === 'APPROVED'));
      if (tagsRes.ok) setAllTags((await tagsRes.json()).tags ?? []);
      if (cfgRes.ok) {
        const { config } = await cfgRes.json();
        setPricing(config?.pricing ?? null);
        if (config?.campaignTestPhones?.length) setTestPhones(config.campaignTestPhones.join(', '));
      }
      if (infoRes.ok) {
        const info = await infoRes.json();
        setCanUseButton(!!info.canUseButton);
        if (info.dailyLimit) setDailyLimit(info.dailyLimit);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  async function refreshPreview(segment) {
    setPreviewing(true);
    try {
      const r = await authFetch(BASE_URL + '/api/campaigns/preview-segment', { method: 'POST', body: { segment } });
      if (r.ok) {
        const data = await r.json();
        setPreview(data);
        if (data.dailyLimit) setDailyLimit(data.dailyLimit);
      }
    } finally {
      setPreviewing(false);
    }
  }

  function openCreate() {
    setForm({ ...DEFAULT_FORM, segment: { ...EMPTY_SEGMENT } });
    setParams([]);
    setPreview(null);
    setError('');
    setComposer(EMPTY_COMPOSER);
    setImageFile(null);
    refreshPreview({ ...EMPTY_SEGMENT });
  }

  function cancel() { setForm(null); setDetail(null); setError(''); }

  function setField(key, val) {
    setForm(p => ({ ...p, [key]: val }));
  }

  function setSegment(patch) {
    setForm(p => {
      const segment = { ...p.segment, ...patch };
      refreshPreview(segment);
      return { ...p, segment };
    });
  }

  function toggleTag(tag) {
    const tags = form.segment.tags.includes(tag)
      ? form.segment.tags.filter(t => t !== tag)
      : [...form.segment.tags, tag];
    setSegment({ tags });
  }

  function pickTemplate(id) {
    const tpl = templates.find(t => t.id === id);
    setField('templateId', id);
    setParams(tpl?.params?.map(() => '') ?? []);
    setImageFile(null);
  }

  const selectedTemplate = templates.find(t => t.id === form?.templateId);
  // Plantilla creada desde Difusiones con botón o link en el texto: la URL
  // destino deja de ser opcional (si no, se manda "-" o un botón sin link).
  const existingTemplateNeedsUrl = form?.mode === 'existing' && (selectedTemplate?.linkMode === 'button' || selectedTemplate?.linkMode === 'text');

  const activeImage = form?.mode === 'new' ? composer.imageFile : imageFile;
  useEffect(() => {
    if (!activeImage) { setImagePreviewUrl(null); return; }
    const url = URL.createObjectURL(activeImage);
    setImagePreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [activeImage]);

  async function handleCreate(e) {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      let campaign;
      let imageError = null;
      if (form.mode === 'new') {
        const fd = new FormData();
        fd.append('data', JSON.stringify({
          name: form.name,
          templateName: composer.templateName,
          category: composer.category,
          bodyText: composer.bodyText,
          linkMode: composer.linkMode,
          buttonText: composer.buttonText,
          targetUrl: form.targetUrl,
          segment: form.segment,
        }));
        if (composer.imageFile) fd.append('image', composer.imageFile);
        const res = await authFetch(BASE_URL + '/api/campaigns/with-template', { method: 'POST', body: fd });
        const data = await readJson(res);
        if (!res.ok) throw new Error(data.error);
        campaign = data.campaign;
      } else {
        if (!selectedTemplate) throw new Error('Elegí una plantilla aprobada');
        const needsImage = selectedTemplate.headerFormat === 'IMAGE';
        if (needsImage && !imageFile) throw new Error('Esta plantilla lleva imagen: subila');
        const res = await authFetch(BASE_URL + '/api/campaigns', {
          method: 'POST',
          body: {
            name: form.name,
            templateName: selectedTemplate.name,
            language: selectedTemplate.language,
            category: selectedTemplate.category,
            paramsTemplate: selectedTemplate.varOrder ? [] : params,
            varOrder: selectedTemplate.varOrder ?? null,
            linkMode: selectedTemplate.linkMode ?? null,
            templateHasImage: needsImage,
            targetUrl: form.targetUrl,
            segment: form.segment,
          },
        });
        const data = await readJson(res);
        if (!res.ok) throw new Error(data.error);
        campaign = data.campaign;
        if (needsImage) {
          const fd = new FormData();
          fd.append('image', imageFile);
          const imgRes = await authFetch(BASE_URL + `/api/campaigns/${campaign.id}/image`, { method: 'POST', body: fd });
          const imgData = await readJson(imgRes);
          // La difusión ya quedó creada aunque falle la imagen: se avisa y se
          // puede reintentar desde el detalle con "Cambiar imagen".
          if (!imgRes.ok) imageError = `La difusión se creó pero falló la imagen: ${imgData.error}`;
        }
      }
      setForm(null);
      await load();
      await openDetail(campaign);
      if (imageError) alert(imageError);
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function fetchDetail(id) {
    const res = await authFetch(BASE_URL + `/api/campaigns/${id}`);
    if (!res.ok) return null;
    const data = await res.json();
    setDetail(data);
    setCampaigns(prev => prev.map(c => c.id === data.campaign.id ? data.campaign : c));
    return data;
  }

  async function openDetail(campaignStub) {
    setTestResults(null);
    const data = await fetchDetail(campaignStub.id);
    // En borrador se recalcula el segmento: el conteo del "Enviar" tiene que ser el de ahora.
    if (data?.campaign?.status === 'draft') refreshPreview(data.campaign.segment ?? {});
  }

  // Cada refresco relee todos los envíos de la difusión: mandando, cada 30 s;
  // esperando cupo o pausada, cada 2 min; con la pestaña oculta, nada.
  useEffect(() => {
    clearInterval(pollRef.current);
    const status = detail?.campaign?.status;
    if (IN_PROGRESS.has(status)) {
      const every = status === 'sending' ? 30000 : 120000;
      const id = detail.campaign.id;
      pollRef.current = setInterval(() => { if (!document.hidden) fetchDetail(id); }, every);
    }
    return () => clearInterval(pollRef.current);
  }, [detail?.campaign?.status, detail?.campaign?.id]);

  // La lista también se refresca sola si hay alguna en curso.
  const anyInProgress = campaigns.some(c => IN_PROGRESS.has(c.status));
  useEffect(() => {
    if (!anyInProgress || form || detail) return undefined;
    const t = setInterval(async () => {
      const res = await authFetch(BASE_URL + '/api/campaigns');
      if (res.ok) setCampaigns((await res.json()).campaigns ?? []);
    }, 30000);
    return () => clearInterval(t);
  }, [anyInProgress, form, detail]);

  const tplPollRef = useRef(null);
  useEffect(() => {
    clearInterval(tplPollRef.current);
    if (detail?.campaign?.status === 'pending_template') {
      const campaignId = detail.campaign.id;
      const checkTemplateStatus = async () => {
        const res = await authFetch(BASE_URL + `/api/campaigns/${campaignId}/template-status`);
        if (res.ok) {
          const { campaign } = await res.json();
          if (campaign.status !== 'pending_template') {
            setDetail(prev => ({ ...prev, campaign }));
            setCampaigns(prev => prev.map(c => c.id === campaign.id ? campaign : c));
            if (campaign.status === 'draft') refreshPreview(campaign.segment ?? {});
          }
        }
      };
      checkTemplateStatus();
      tplPollRef.current = setInterval(checkTemplateStatus, 10000);
    }
    return () => clearInterval(tplPollRef.current);
  }, [detail?.campaign?.status, detail?.campaign?.id]);

  async function handleChangeImage(file) {
    if (!file || !detail) return;
    const fd = new FormData();
    fd.append('image', file);
    const res = await authFetch(BASE_URL + `/api/campaigns/${detail.campaign.id}/image`, { method: 'POST', body: fd });
    const data = await readJson(res);
    if (!res.ok) { alert(`No se pudo subir la imagen: ${data.error}`); return; }
    setDetail(prev => ({ ...prev, campaign: data.campaign }));
  }

  async function handleTestSend() {
    if (!detail) return;
    setTesting(true);
    setTestResults(null);
    try {
      const res = await authFetch(BASE_URL + `/api/campaigns/${detail.campaign.id}/test`, { method: 'POST', body: { phones: testPhones } });
      const data = await readJson(res);
      if (!res.ok) throw new Error(data.error);
      setTestResults(data.results);
    } catch (err) {
      alert(`No se pudo enviar la prueba: ${err.message}`);
    } finally {
      setTesting(false);
    }
  }

  async function campaignAction(action, { confirmText, doneText } = {}) {
    if (!detail) return;
    if (confirmText && !confirm(confirmText)) return;
    setBusy(action);
    try {
      const res = await authFetch(BASE_URL + `/api/campaigns/${detail.campaign.id}/${action}`, { method: 'POST' });
      const data = await readJson(res);
      if (!res.ok) throw new Error(data.error);
      await fetchDetail(detail.campaign.id);
      if (doneText) alert(doneText(data));
    } catch (err) {
      alert(`No se pudo: ${err.message}`);
    } finally {
      setBusy('');
    }
  }

  function handleSend() {
    const count = preview?.whatsappCount ?? 0;
    const warn = daysWarning(count, dailyLimit);
    campaignAction('send', {
      confirmText: `¿Mandar "${detail.campaign.name}" a ${count} contactos?${warn ? `\n\n${warn}` : ''}\n\nNo se puede deshacer.`,
    }).then(load);
  }

  async function handleDelete(c) {
    if (!confirm(`¿Eliminar la difusión "${c.name}"?`)) return;
    const res = await authFetch(BASE_URL + `/api/campaigns/${c.id}`, { method: 'DELETE' });
    if (!res.ok) { alert((await readJson(res)).error); return; }
    setCampaigns(prev => prev.filter(x => x.id !== c.id));
    if (detail?.campaign?.id === c.id) setDetail(null);
  }

  const formCount = preview?.whatsappCount ?? 0;
  const formWarning = daysWarning(formCount, dailyLimit);
  const retryable = (detail?.errorBreakdown ?? []).filter(r => r.retryable).reduce((n, r) => n + r.count, 0);

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <div>
          <h1 className={styles.title}>Difusiones</h1>
          <p className={styles.subtitle}>
            Mandá una plantilla a todos los contactos o a un segmento, y mirá cuántos la recibieron, la leyeron y
            tocaron el link. Para no pasar el límite de Meta se manda de a {dailyLimit} por día (se cambia en Configuración).
          </p>
        </div>
        {!form && !detail && (
          <button className={styles.btnPrimary} onClick={openCreate}>+ Nueva difusión</button>
        )}
      </header>

      <div className={styles.body}>
        {form && (
          <form className={styles.form} onSubmit={handleCreate}>
            <h2 className={styles.formTitle}>Nueva difusión</h2>

            <div className={styles.field}>
              <label className={styles.label}>Nombre (interno, no lo ve el destinatario)</label>
              <input className={styles.input} value={form.name} onChange={e => setField('name', e.target.value)} required placeholder="Ej: Aniversario diciembre" />
            </div>

            <div className={styles.field}>
              <label className={styles.label}>Mensaje</label>
              <div className={styles.modeSwitch}>
                <button type="button" className={`${styles.tagChip} ${form.mode === 'existing' ? styles.tagChipActive : ''}`} onClick={() => setField('mode', 'existing')}>Usar plantilla aprobada</button>
                <button type="button" className={`${styles.tagChip} ${form.mode === 'new' ? styles.tagChipActive : ''}`} onClick={() => setField('mode', 'new')}>Crear plantilla nueva</button>
              </div>
            </div>

            <div className={styles.composeGrid}>
              <div className={styles.composeMain}>
                {form.mode === 'new' ? (
                  <TemplateComposer value={composer} onChange={setComposer} canUseButton={canUseButton} campaignName={form.name} />
                ) : (
                  <>
                    <div className={styles.field}>
                      <label className={styles.label}>Plantilla aprobada</label>
                      {templates.length === 0 ? (
                        <p className={styles.hint}>No hay plantillas aprobadas todavía. Creá una nueva acá arriba o en Plantillas.</p>
                      ) : (
                        <select className={styles.input} value={form.templateId} onChange={e => pickTemplate(e.target.value)} required={form.mode === 'existing'}>
                          <option value="">Seleccioná una plantilla…</option>
                          {templates.map(t => <option key={t.id} value={t.id}>{t.displayName} ({t.name})</option>)}
                        </select>
                      )}
                      {selectedTemplate && <p className={styles.templatePreview}>{selectedTemplate.bodyText}</p>}
                    </div>

                    {selectedTemplate?.headerFormat === 'IMAGE' && (
                      <div className={styles.field}>
                        <HeaderImageInput onChange={setImageFile} required>
                          <label className={styles.label}>Imagen de esta difusión</label>
                        </HeaderImageInput>
                        <p className={styles.hint}>{IMAGE_SIZE_HINT}</p>
                      </div>
                    )}

                    {selectedTemplate?.params?.length > 0 && !selectedTemplate.varOrder && (
                      <div className={styles.field}>
                        <label className={styles.label}>Parámetros de la plantilla</label>
                        <p className={styles.hint}>
                          Podés usar <code>{'{{nombre}}'}</code> para el nombre del contacto
                          {form.targetUrl && <> y <code>{'{{link}}'}</code> para el link trackeado</>}.
                        </p>
                        {selectedTemplate.params.map((desc, i) => (
                          <div key={i} className={styles.paramRow}>
                            <span className={styles.paramLabel}>{`{{${i + 1}}}`} {desc}</span>
                            <input
                              className={styles.input}
                              value={params[i] ?? ''}
                              onChange={e => setParams(prev => { const n = [...prev]; n[i] = e.target.value; return n; })}
                              placeholder={desc}
                            />
                          </div>
                        ))}
                      </div>
                    )}
                  </>
                )}

                {(form.mode === 'new' ? composer.linkMode !== 'none' : true) && (
                  <div className={styles.field}>
                    <label className={styles.label}>{form.mode === 'new' || existingTemplateNeedsUrl ? 'URL destino del link' : 'Link a trackear (opcional)'}</label>
                    <input className={styles.input} type="url" value={form.targetUrl} onChange={e => setField('targetUrl', e.target.value)} placeholder="https://selvaggio.com.ar/..." required={form.mode === 'new' || existingTemplateNeedsUrl} />
                    <p className={styles.hint}>Cada contacto recibe un link corto propio para contar los clicks, y el link lleva utm_source=whatsapp&amp;utm_medium=difusion para verlo en Analytics.</p>
                  </div>
                )}
              </div>

              <WhatsAppPreview
                imageUrl={imagePreviewUrl}
                text={renderPreview(form.mode === 'new' ? composer.bodyText : selectedTemplate?.bodyText ?? '', preview?.sample?.[0]?.contactName)}
                buttonText={form.mode === 'new'
                  ? (composer.linkMode === 'button' ? composer.buttonText : null)
                  : (selectedTemplate?.button?.text ?? (selectedTemplate?.hasUrlButton ? 'Link' : null))}
              />
            </div>

            <div className={styles.field}>
              <label className={styles.label}>Segmento</label>
              <div className={styles.segmentRow}>
                <input
                  className={styles.input}
                  type="search"
                  placeholder="Buscar por nombre/teléfono…"
                  value={form.segment.q}
                  onChange={e => setSegment({ q: e.target.value })}
                />
                <select className={styles.input} value={form.segment.channel} onChange={e => setSegment({ channel: e.target.value })}>
                  <option value="">Todos los canales</option>
                  <option value="whatsapp">WhatsApp</option>
                  <option value="instagram">Instagram</option>
                </select>
              </div>
              {allTags.length > 0 && (
                <div className={styles.tagFilterRow}>
                  {allTags.map(t => (
                    <button
                      type="button"
                      key={t}
                      className={`${styles.tagChip} ${form.segment.tags.includes(t) ? styles.tagChipActive : ''}`}
                      onClick={() => toggleTag(t)}
                    >
                      {t}
                    </button>
                  ))}
                </div>
              )}

              <label className={styles.ordersFilterLabel}>
                <input
                  type="checkbox"
                  checked={!!form.segment.excludeRecentChatHours}
                  onChange={e => setSegment({ excludeRecentChatHours: e.target.checked ? '48' : '' })}
                />
                No mandar a quienes escribieron en las últimas
                <input className={styles.advInput} type="number" min="1" value={form.segment.excludeRecentChatHours}
                  onChange={e => setSegment({ excludeRecentChatHours: e.target.value })} placeholder="48" />
                hs
              </label>
              <label className={styles.ordersFilterLabel}>
                <input
                  type="checkbox"
                  checked={!!form.segment.excludeBroadcastDays}
                  onChange={e => setSegment({ excludeBroadcastDays: e.target.checked ? '7' : '' })}
                />
                No mandar a quienes recibieron una difusión en los últimos
                <input className={styles.advInput} type="number" min="1" value={form.segment.excludeBroadcastDays}
                  onChange={e => setSegment({ excludeBroadcastDays: e.target.value })} placeholder="7" />
                días
              </label>
              <label className={styles.ordersFilterLabel}>
                <input
                  type="checkbox"
                  checked={!!form.segment.randomLimit}
                  onChange={e => setSegment({ randomLimit: e.target.checked ? String(dailyLimit) : '' })}
                />
                Mandar sólo a
                <input className={styles.advInput} type="number" min="1" value={form.segment.randomLimit}
                  onChange={e => setSegment({ randomLimit: e.target.value })} placeholder={String(dailyLimit)} />
                contactos al azar del segmento
              </label>

              <p className={styles.previewCount}>
                {previewing ? 'Calculando…' : preview ? (
                  <>
                    📤 <strong>{preview.whatsappCount}</strong> contactos de WhatsApp van a recibir este mensaje
                    {preview.random ? ` (sorteados al enviar, de ${preview.whatsappAvailable} del segmento)` : ''}.
                  </>
                ) : ''}
              </p>
              {!previewing && formWarning && <p className={styles.warning}>⏳ {formWarning}</p>}
              <CostEstimate
                count={formCount}
                category={form.mode === 'new' ? composer.category : selectedTemplate?.category}
                pricing={pricing}
              />
            </div>

            {error && <p className={styles.error}>{error}</p>}
            <div className={styles.formActions}>
              <button type="button" className={styles.btnSecondary} onClick={cancel}>Cancelar</button>
              <button type="submit" className={styles.btnPrimary} disabled={saving}>
                {saving ? 'Guardando…' : form.mode === 'new' ? 'Guardar y mandar a aprobar' : 'Guardar borrador'}
              </button>
            </div>
          </form>
        )}

        {detail && (
          <CampaignDetail
            detail={detail}
            preview={preview}
            previewing={previewing}
            dailyLimit={dailyLimit}
            busy={busy}
            retryable={retryable}
            testPhones={testPhones}
            setTestPhones={setTestPhones}
            testing={testing}
            testResults={testResults}
            onBack={cancel}
            onSend={handleSend}
            onTest={handleTestSend}
            onChangeImage={handleChangeImage}
            onAction={campaignAction}
          />
        )}

        {!form && !detail && (
          loading ? (
            <p className={styles.empty}>Cargando…</p>
          ) : campaigns.length === 0 ? (
            <p className={styles.empty}>Todavía no creaste ninguna difusión.</p>
          ) : (
            <div className={styles.table}>
              <div className={styles.tableHead}>
                <span>Nombre</span>
                <span>Plantilla</span>
                <span>Estado</span>
                <span>Estadísticas</span>
                <span>Fecha</span>
                <span></span>
              </div>
              {campaigns.map(c => {
                const p = campaignProgress(c);
                const next = c.status === 'waiting_limit' ? formatNextAt(c.resumeAt) : null;
                return (
                  <div key={c.id} className={styles.tableRow}>
                    <button className={styles.campaignNameBtn} onClick={() => openDetail(c)}>{c.name}</button>
                    <span className={styles.muted}>{c.templateName}</span>
                    <span>
                      <span className={`${styles.statusBadge} ${styles[STATUS_CLASS[c.status]] ?? ''}`}>{STATUS_LABEL[c.status] ?? c.status}</span>
                      {next && <span className={styles.muted}> sigue {next}</span>}
                    </span>
                    <span className={styles.muted}>
                      {IN_PROGRESS.has(c.status) ? `${p.done}/${p.total} enviados` : `${c.stats?.sent ?? 0}/${c.stats?.total ?? 0}`}
                      {' · '}{c.stats?.read ?? 0} leídos · {c.stats?.clicked ?? 0} clicks
                    </span>
                    <span className={styles.muted}>{formatDate(c.sentAt ?? c.createdAt)}</span>
                    <div className={styles.rowActions}>
                      {DELETABLE.has(c.status) && (
                        <button className={`${styles.actionBtn} ${styles.actionBtnDanger}`} onClick={() => handleDelete(c)}>Eliminar</button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )
        )}
      </div>
    </div>
  );
}

function CampaignDetail({
  detail, preview, previewing, dailyLimit, busy, retryable, testPhones, setTestPhones, testing, testResults,
  onBack, onSend, onTest, onChangeImage, onAction,
}) {
  const { campaign, errorBreakdown = [], quota } = detail;
  const stats = campaign.stats ?? {};
  const status = campaign.status;
  const progress = progressText(campaign);
  const draftCount = preview?.whatsappCount ?? 0;
  const draftWarning = status === 'draft' ? daysWarning(draftCount, dailyLimit) : null;
  const token = encodeURIComponent(localStorage.getItem('selvaggio_token') ?? '');

  return (
    <div className={styles.detailPanel}>
      <div className={styles.detailHead}>
        <div>
          <h2 className={styles.formTitle}>{campaign.name}</h2>
          <p className={styles.hint}>
            Plantilla: {campaign.templateName} · Creada {formatDate(campaign.createdAt)}
            {campaign.sentAt && <> · Envío iniciado {formatDate(campaign.sentAt)}</>}
          </p>
        </div>
        <button className={styles.btnSecondary} onClick={onBack}>← Volver</button>
      </div>

      <div className={styles.statsGrid}>
        <Stat label="Total" value={stats.total} />
        <Stat label="Enviados" value={stats.sent} />
        <Stat label="Fallidos" value={stats.failed} tone="danger" />
        <Stat label="Entregados" value={stats.delivered} />
        <Stat label="Leídos" value={stats.read} tone="info" />
        <Stat label="Clicks" value={stats.clicked} tone="success" />
      </div>

      {progress && (
        <div className={status === 'paused_meta' ? styles.alertBox : styles.progressBox}>
          <strong>{progress}</strong>
          {status === 'waiting_limit' && quota && (
            <span className={styles.hint}>
              En las últimas 24 h salieron {quota.used} de {quota.limit} difusiones permitidas. Sigue sola, no hace falta tocar nada.
            </span>
          )}
          {campaign.pauseReason && <span className={styles.hint}>{campaign.pauseReason}</span>}
          <div className={styles.actionsRow}>
            {['sending', 'waiting_limit'].includes(status) && (
              <button className={styles.btnSecondary} disabled={!!busy} onClick={() => onAction('pause')}>
                {busy === 'pause' ? 'Pausando…' : '⏸ Pausar'}
              </button>
            )}
            {['paused', 'paused_meta'].includes(status) && (
              <button
                className={styles.btnPrimary}
                disabled={!!busy}
                onClick={() => onAction('resume', status === 'paused_meta'
                  ? { confirmText: 'Meta la frenó por límite/spam. Si reanudás muy pronto puede volver a bloquear el número (y las confirmaciones de reserva). ¿Reanudar igual?' }
                  : {})}
              >
                {busy === 'resume' ? 'Reanudando…' : '▶ Reanudar'}
              </button>
            )}
            <button
              className={`${styles.btnSecondary} ${styles.btnDangerText}`}
              disabled={!!busy}
              onClick={() => onAction('cancel-remaining', {
                confirmText: 'No se le va a mandar a los que faltan y la difusión queda como terminada. ¿Seguro?',
                doneText: (d) => `Listo: ${d.cancelled} quedaron sin mandar.`,
              })}
            >
              Terminar acá
            </button>
          </div>
        </div>
      )}

      {status === 'pending_template' && (
        <p className={styles.hint}>⏳ Esperando que Meta apruebe la plantilla. Esto se actualiza solo; cuando se apruebe se habilita Enviar.</p>
      )}
      {status === 'template_rejected' && (
        <p className={styles.error}>Meta rechazó la plantilla{campaign.templateRejectedReason ? `: ${campaign.templateRejectedReason}` : ''}. Borrá esta difusión y creala de nuevo corrigiendo el texto.</p>
      )}
      {campaign.templateHasImage && ['draft', 'pending_template'].includes(status) && (
        <div className={styles.imageRow}>
          {campaign.headerImage?.mediaId && (
            <img className={styles.imageThumb} alt="" src={`${BASE_URL}/api/conversations/media/${campaign.headerImage.mediaId}?token=${token}`} />
          )}
          <label className={styles.btnSecondary}>
            <HeaderImageInput onChange={(f) => f && onChangeImage(f)} hidden>Cambiar imagen</HeaderImageInput>
          </label>
        </div>
      )}

      {status === 'draft' && (
        <div className={styles.testBox}>
          <label className={styles.label}>Enviar prueba</label>
          <textarea
            className={styles.textareaInput}
            rows={2}
            value={testPhones}
            onChange={e => setTestPhones(e.target.value)}
            placeholder="11 5555-1234, 11 4444-3333"
          />
          <p className={styles.hint}>
            Uno o varios números (hasta 10), separados por coma o uno por línea. Reciben el mismo mensaje, pero no
            cuenta en las estadísticas ni cambia el estado de la difusión. Meta cobra cada prueba como un mensaje más.
          </p>
          <button type="button" className={styles.btnSecondary} onClick={onTest} disabled={testing || !testPhones.trim()}>
            {testing ? 'Enviando prueba…' : '🧪 Enviar prueba'}
          </button>
          {testResults && (
            <ul className={styles.testResults}>
              {testResults.map(r => (
                <li key={r.phone} className={r.ok ? styles.testOk : styles.testFail}>
                  {r.ok ? '✓' : '✗'} {r.phone}{r.error ? ` — ${r.error}` : ''}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
      {status === 'draft' && (
        <div className={styles.sendBox}>
          <p className={styles.previewCount}>
            {previewing ? 'Calculando destinatarios…' : <>📤 Va a <strong>{draftCount}</strong> contactos de WhatsApp.</>}
          </p>
          {draftWarning && <p className={styles.warning}>⏳ {draftWarning}</p>}
          <button className={styles.btnPrimary} onClick={onSend} disabled={!!busy || previewing || draftCount === 0}>
            {busy === 'send' ? 'Preparando…' : '🚀 Enviar difusión'}
          </button>
        </div>
      )}

      {errorBreakdown.length > 0 && (
        <div className={styles.errorsBox}>
          <div className={styles.errorsHead}>
            <h3 className={styles.formTitle}>Por qué fallaron</h3>
            {retryable > 0 && (
              <button
                className={styles.btnSecondary}
                disabled={!!busy}
                onClick={() => onAction('retry-rate-limited', {
                  confirmText: `Se vuelven a la cola ${retryable} envíos que Meta frenó por límite, y salen por tandas de ${dailyLimit} por día. Los demás errores no se reintentan. ¿Seguir?`,
                  doneText: (d) => `Listo: ${d.retried} envíos vuelven a salir por tandas.`,
                })}
              >
                {busy === 'retry-rate-limited' ? 'Reintentando…' : `🔁 Reintentar fallidos por límite (${retryable})`}
              </button>
            )}
          </div>
          <table className={styles.errorsTable}>
            <tbody>
              {errorBreakdown.map(r => (
                <tr key={r.code ?? 'none'}>
                  <td className={styles.errorCode}>{r.code ?? '—'}</td>
                  <td className={styles.errorCount}>{r.count}</td>
                  <td>{r.label}{r.retryable && <span className={styles.retryTag}>reintentable</span>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function Stat({ label, value, tone }) {
  return (
    <div className={`${styles.statCard} ${tone ? styles[`stat_${tone}`] : ''}`}>
      <span className={styles.statValue}>{value ?? 0}</span>
      <span className={styles.statLabel}>{label}</span>
    </div>
  );
}
