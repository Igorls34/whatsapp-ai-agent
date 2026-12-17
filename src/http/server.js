// Montagem do servidor HTTP do backend — somente API.
//
// O HTML do chat, do painel e do QR vive no repo do frontend (Netlify).
//   /api/*   → chat, painel, configurações, agente e pareamento
//   /qr.png  → imagem do QR do WhatsApp
//   /health  → healthcheck do app
import http from 'node:http';
import { createRouter } from './router.js';
import { criarGuardAdmin } from './auth.js';
import { json } from './respond.js';
import { registrarRotasAdmin } from './routes/admin.js';
import { registrarRotasChat } from './routes/chat.js';
import { registrarRotasQr } from './routes/qr.js';
import { registrarRotasHealth } from './routes/health.js';
import { registrarRotasConfiguracoes } from './routes/configuracoes.js';
import { registrarRotasAgente } from './routes/agente.js';

export function criarRouterPadrao({ config, brain, repos, memory, webAgent, conversation, qrState, onAgendaAlterada }) {
  const router = createRouter({ guards: { admin: criarGuardAdmin(config.admin.token) } });
  registrarRotasAdmin(router, { repos: repos || brain.repos });
  registrarRotasChat(router, { config, repos: repos || brain.repos, memory, webAgent, conversation });
  registrarRotasQr(router, { qrState });
  registrarRotasHealth(router, { brain, qrState });
  registrarRotasConfiguracoes(router, { settings: brain.settings, onAgendaAlterada });
  registrarRotasAgente(router, { config, qrState });
  return router;
}

// CORS para o front hospedado no Netlify (origem diferente da API via ngrok).
// Vale para preflight e para as respostas reais — sem isto o navegador bloqueia.
const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization, Ngrok-Skip-Browser-Warning',
};

// Cria o servidor HTTP a partir de um router. Trata CORS (preflight) e converte
// erros não capturados em 500, sem derrubar o processo.
export function criarServidorHttp({ router, logPrefixo = 'http' }) {
  return http.createServer(async (req, res) => {
    for (const [nome, valor] of Object.entries(CORS)) {
      if (typeof res.setHeader === 'function') res.setHeader(nome, valor);
    }

    if (req.method === 'OPTIONS') {
      res.writeHead(204);
      return res.end();
    }

    try {
      const tratado = await router.handle(req, res);
      if (!tratado) return json(res, 404, { ok: false, erro: 'Rota não encontrada.' });
    } catch (err) {
      console.error(`[${logPrefixo}] erro:`, err);
      if (!res.headersSent) return json(res, 500, { ok: false, erro: 'Erro interno do servidor.' });
      return res.end();
    }
  });
}
