import test from 'node:test';
import assert from 'node:assert/strict';
import { criarServidorHttp } from '../src/http/server.js';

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
