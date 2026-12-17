import test from 'node:test';
import assert from 'node:assert/strict';
import { criarServidorHttp } from '../src/http/server.js';
import { registrarRotasQr } from '../src/http/routes/qr.js';
import { createRouter } from '../src/http/router.js';
import { createQrState } from '../src/whatsapp/qrState.js';

test('respostas reais também liberam CORS para o front no Netlify', async () => {
  const router = createRouter();
  registrarRotasQr(router, { qrState: createQrState() });
  const server = criarServidorHttp({ router });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));

  try {
    const { port } = server.address();
    const res = await fetch(`http://127.0.0.1:${port}/api/qr`, {
      headers: { Origin: 'https://wpp-ai-agent.netlify.app' },
    });

    assert.equal(res.status, 200);
    assert.equal(res.headers.get('access-control-allow-origin'), '*');
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});

test('OPTIONS libera o header usado para pular o interstitial do ngrok', async () => {
  const server = criarServidorHttp({ router: { handle: () => true } });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));

  try {
    const { port } = server.address();
    const res = await fetch(`http://127.0.0.1:${port}/api/chat`, {
      method: 'OPTIONS',
      headers: {
        Origin: 'https://exemplo.netlify.app',
        'Access-Control-Request-Method': 'POST',
        'Access-Control-Request-Headers': 'ngrok-skip-browser-warning',
      },
    });

    assert.equal(res.status, 204);
    assert.match(
      res.headers.get('access-control-allow-headers') || '',
      /ngrok-skip-browser-warning/i
    );
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});
