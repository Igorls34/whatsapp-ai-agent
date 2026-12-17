import { createRemoteAgentClient } from '../llm/agentClient.js';
import { createRemoteAgent } from '../llm/remoteAgent.js';
import { carregarPersona } from '../prompt/persona.js';

// Permite alternar entre agente embutido (local) e agente remoto (serviço separado).
export function wrapChannelAgent({ agentLocal, executor, config, canal }) {
  const mode = (config.agent?.mode || 'local').toLowerCase();
  if (mode !== 'remote') return agentLocal;
  const client = createRemoteAgentClient({
    baseUrl: config.agent?.url || 'http://127.0.0.1:4100',
    token: config.agent?.token || '',
    timeoutMs: config.limites?.llmTimeoutMs || 120000,
  });
  console.log(`[agent] modo remoto (${canal}) -> ${config.agent?.url}`);
  return createRemoteAgent({ client, executor, personaLoader: carregarPersona });
}
