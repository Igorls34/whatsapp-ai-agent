// Rotas da API de pareamento do WhatsApp: status JSON e imagem PNG.
// A página de QR vive no repo do frontend (Netlify); o backend não serve HTML.
import QRCode from 'qrcode';
import { buffer, json } from '../respond.js';

export function registrarRotasQr(router, { qrState }) {
  router.get('/api/qr', ({ res }) => {
    const { conectado, qr, atualizadoEm } = qrState.estado();
    return json(res, 200, {
      ok: true,
      conectado,
      temQr: Boolean(qr),
      atualizadoEm,
    });
  });

  router.get('/qr.png', async ({ res }) => {
    const { qr } = qrState.estado();
    if (!qr) {
      return json(res, 404, { ok: false, erro: 'Nenhum QR disponível no momento.' });
    }
    try {
      const png = await QRCode.toBuffer(qr, { width: 360, margin: 2 });
      return buffer(res, 200, png, 'image/png');
    } catch (err) {
      console.error('[qr] falha ao gerar PNG:', err.message);
      return json(res, 500, { ok: false, erro: 'Falha ao gerar o QR.' });
    }
  });
}
