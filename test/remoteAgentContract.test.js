import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { createRemoteAgent } from '../src/llm/remoteAgent.js';
import { createRemoteAgentClient } from '../src/llm/agentClient.js';

const payloadBase = {
  telefone: 'web_teste',
  resumo: '',
  mensagem: 'oi',
  servicos: [],
  imagens: [],
  canal: 'web',
};

test('remoteAgent usa client.respond e devolve texto do engine', async () => {
  let recebido = null;
  const client = {
    async respond(payload) {
      recebido = payload;
      return { ok: true, type: 'text', text: 'Resposta do engine' };
    },
  };
  const agent = createRemoteAgent({ client, executor: () => { throw new Error('tool não esperada'); } });

  assert.equal(await agent.run(payloadBase), 'Resposta do engine');
  assert.equal(recebido.mensagem, 'oi');
  assert.equal(recebido.canal, 'web');
});

test('remoteAgent executa tool_call e refaz o turno com o resultado', async () => {
  const chamadas = [];
  const client = {
    async respond(payload) {
      chamadas.push(payload);
      if (chamadas.length === 1) {
        return { ok: true, type: 'tool_call', name: 'listar_servicos', arguments: {} };
      }
      return { ok: true, type: 'text', text: 'Pronto, listei.' };
    },
  };
  const executadas = [];
  const agent = createRemoteAgent({
    client,
    executor: (nome, args) => {
      executadas.push({ nome, args });
      return ['Serviço A'];
    },
  });

  assert.equal(await agent.run(payloadBase), 'Pronto, listei.');
  assert.deepEqual(executadas.map((e) => e.nome), ['listar_servicos']);
  assert.equal(executadas[0].args.telefone, 'web_teste');
  assert.match(chamadas[1].mensagem, /listar_servicos/);
});

test('createRemoteAgentClient expõe respond com o envelope completo do engine', async () => {
  const server = http.createServer(async (req, res) => {
    let corpo = '';
    for await (const parte of req) corpo += parte;
    assert.equal(JSON.parse(corpo).mensagem, 'oi');
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ ok: true, type: 'tool_call', name: 'agendar', arguments: { dia: '2026-12-20' } }));
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));

  try {
    const { port } = server.address();
    const client = createRemoteAgentClient({ baseUrl: `http://127.0.0.1:${port}` });
    const resposta = await client.respond(payloadBase);

    assert.equal(resposta.type, 'tool_call');
    assert.equal(resposta.name, 'agendar');
    assert.deepEqual(resposta.arguments, { dia: '2026-12-20' });
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});

test('createRemoteAgentClient transforma erro HTTP em mensagem do engine', async () => {
  const server = http.createServer((req, res) => {
    res.writeHead(500, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ ok: false, erro: 'modelo indisponível' }));
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));

  try {
    const { port } = server.address();
    const client = createRemoteAgentClient({ baseUrl: `http://127.0.0.1:${port}` });
    await assert.rejects(() => client.respond(payloadBase), /modelo indisponível/);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});
