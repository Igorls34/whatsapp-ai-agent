import test from 'node:test';
import assert from 'node:assert/strict';
import { createRouter } from '../src/http/router.js';
import { registrarRotasAdmin } from '../src/http/routes/admin.js';
import { registrarRotasChat } from '../src/http/routes/chat.js';
import { registrarRotasQr } from '../src/http/routes/qr.js';

function req(method, path) {
  return { method, url: path, headers: { host: 'localhost' } };
}

function res() {
  return {
    headersSent: false,
    writeHead() { return this; },
    setHeader() { return this; },
    getHeader() { return null; },
    end() { return this; },
  };
}

function montarRouter() {
  const repos = {
    getCliente: () => null,
    upsertCliente: () => {},
    tocarUltimaInteracao: () => {},
    estadoChat: () => ({ bloqueado: false }),
  };
  const router = createRouter({ guards: { admin: () => true } });
  registrarRotasAdmin(router, { repos });
  registrarRotasChat(router, { config: { limites: {} }, repos, memory: {}, webAgent: {}, conversation: {} });
  registrarRotasQr(router, {
    qrState: { estado: () => ({ conectado: false, qr: null, atualizadoEm: null }) },
  });
  return router;
}

test('backend não serve mais páginas HTML do chat, painel ou QR', async () => {
  const router = montarRouter();

  for (const caminho of ['/', '/chat', '/admin', '/admin/', '/qr', '/vendor/bootstrap.min.css']) {
    assert.equal(
      await router.handle(req('GET', caminho), res()),
      false,
      `${caminho} não deveria ser servido pelo backend`
    );
  }
});

test('backend continua servindo as APIs do chat e do QR', async () => {
  const router = montarRouter();

  assert.equal(await router.handle(req('GET', '/api/qr'), res()), true);
  assert.equal(await router.handle(req('GET', '/api/start'), res()), true);
});
