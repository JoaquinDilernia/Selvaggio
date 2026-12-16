import { Router } from 'express';
import multer from 'multer';
import {
  listCampaigns,
  getCampaignDetail,
  createCampaign,
  createCampaignWithTemplate,
  setCampaignImage,
  refreshTemplateStatus,
  deleteCampaign,
  sendCampaign,
  sendCampaignTest,
  resolveSegmentRecipients,
  getDailyLimit,
  getBroadcastQuota,
  pauseCampaign,
  resumeCampaign,
  retryRateLimited,
  cancelRemaining,
} from '../services/campaign.service.js';
import { daysNeeded } from '../services/campaignQueue.js';

const router = Router();
// El panel ya achica la foto a JPG de menos de 5 MB antes de subirla; este
// límite sólo corta archivos absurdos.
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 16 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => cb(null, file.mimetype.startsWith('image/')),
});
const publicBaseUrl = () => process.env.PUBLIC_BASE_URL?.replace(/\/$/, '') || null;
const fail = (res, err) => res.status(err.status ?? 500).json({ error: err.message });

router.get('/', async (req, res) => {
  try {
    res.json({ campaigns: await listCampaigns() });
  } catch (err) {
    fail(res, err);
  }
});

// Datos para armar el formulario: si se puede usar botón URL, el límite
// diario de difusiones y cuánto cupo queda en las últimas 24 h.
router.get('/meta-info', async (req, res) => {
  try {
    const dailyLimit = await getDailyLimit();
    res.json({ canUseButton: !!publicBaseUrl(), dailyLimit, quota: await getBroadcastQuota(dailyLimit) });
  } catch (err) {
    fail(res, err);
  }
});

// Previsualización del segmento antes de crear/mandar la campaña — misma
// función que usa el envío real, así el conteo que ve el agente es exacto.
router.post('/preview-segment', async (req, res) => {
  try {
    const segment = req.body.segment ?? {};
    const { available, recipients } = await resolveSegmentRecipients(segment);
    const dailyLimit = await getDailyLimit();
    res.json({
      whatsappCount: recipients.length,
      whatsappAvailable: available,
      // Con "al azar" el envío sortea al mandar; acá sólo se informa cuántos van.
      random: recipients.length < available,
      dailyLimit,
      days: daysNeeded(recipients.length, dailyLimit),
      sample: recipients.slice(0, 10).map(c => ({ contactId: c.contactId, contactName: c.contactName })),
    });
  } catch (err) {
    fail(res, err);
  }
});

router.post('/with-template', upload.single('image'), async (req, res) => {
  try {
    let data;
    try { data = JSON.parse(req.body.data ?? '{}'); } catch { return res.status(400).json({ error: 'Datos inválidos' }); }
    const campaign = await createCampaignWithTemplate({
      data, imageFile: req.file ?? null, publicBaseUrl: publicBaseUrl(), createdBy: req.agent?.email ?? null,
    });
    res.status(201).json({ campaign });
  } catch (err) {
    fail(res, err);
  }
});

router.post('/', async (req, res) => {
  try {
    const { name, templateName, language, category, paramsTemplate, targetUrl, segment, varOrder, linkMode, templateHasImage } = req.body;
    const campaign = await createCampaign({
      name, templateName, language, category, paramsTemplate, targetUrl, segment, varOrder, linkMode, templateHasImage,
      createdBy: req.agent?.email ?? null,
    });
    res.status(201).json({ campaign });
  } catch (err) {
    fail(res, err);
  }
});

router.get('/:id', async (req, res) => {
  try {
    const detail = await getCampaignDetail(req.params.id);
    if (!detail) return res.status(404).json({ error: 'Campaña no encontrada' });
    res.json(detail);
  } catch (err) {
    fail(res, err);
  }
});

router.post('/:id/image', upload.single('image'), async (req, res) => {
  try {
    res.json({ campaign: await setCampaignImage(req.params.id, req.file ?? null) });
  } catch (err) {
    fail(res, err);
  }
});

router.get('/:id/template-status', async (req, res) => {
  try {
    res.json({ campaign: await refreshTemplateStatus(req.params.id) });
  } catch (err) {
    fail(res, err);
  }
});

router.post('/:id/send', async (req, res) => {
  try {
    // PUBLIC_BASE_URL: si no está seteada, la campaña igual se manda pero
    // sin link corto trackeable (ver campaign.service.js).
    res.json(await sendCampaign(req.params.id, publicBaseUrl()));
  } catch (err) {
    fail(res, err);
  }
});

router.post('/:id/test', async (req, res) => {
  try {
    res.json(await sendCampaignTest(req.params.id, req.body.phones, {
      publicBaseUrl: publicBaseUrl(), sentBy: req.agent?.email ?? null,
    }));
  } catch (err) {
    fail(res, err);
  }
});

router.post('/:id/pause', async (req, res) => {
  try {
    res.json({ campaign: await pauseCampaign(req.params.id, req.agent?.email ?? null) });
  } catch (err) {
    fail(res, err);
  }
});

router.post('/:id/resume', async (req, res) => {
  try {
    res.json({ campaign: await resumeCampaign(req.params.id) });
  } catch (err) {
    fail(res, err);
  }
});

router.post('/:id/retry-rate-limited', async (req, res) => {
  try {
    res.json(await retryRateLimited(req.params.id));
  } catch (err) {
    fail(res, err);
  }
});

router.post('/:id/cancel-remaining', async (req, res) => {
  try {
    res.json(await cancelRemaining(req.params.id));
  } catch (err) {
    fail(res, err);
  }
});

router.delete('/:id', async (req, res) => {
  try {
    await deleteCampaign(req.params.id);
    res.json({ ok: true });
  } catch (err) {
    fail(res, err);
  }
});

// Multer (ej: imagen > 16MB) u otro error no manejado en las rutas de arriba
// llega acá en vez de tirar el HTML por defecto de Express.
router.use((err, req, res, next) => {
  if (err?.code === 'LIMIT_FILE_SIZE') return res.status(413).json({ error: 'La imagen supera los 16 MB' });
  res.status(err?.status ?? 500).json({ error: err?.message ?? 'Error interno' });
});

export default router;
