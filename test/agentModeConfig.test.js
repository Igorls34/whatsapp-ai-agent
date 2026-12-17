import test from 'node:test';
import assert from 'node:assert/strict';
import { config } from '../src/config.js';

test('config expõe as opções do agente remoto', () => {
  assert.ok(config.agent, 'config.agent deve existir');
  assert.ok(['local', 'remote'].includes(config.agent.mode), 'modo deve ser local ou remote');
  assert.equal(typeof config.agent.url, 'string');
  assert.equal(typeof config.agent.token, 'string');
});
