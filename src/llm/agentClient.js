/**
 * Cliente HTTP do serviço de agente (modo remoto).
 * O backend usa isso quando AGENT_MODE=remote.
 */
export function createRemoteAgentClient({ baseUrl, token, timeoutMs = 60000 }) {
  const base = String(baseUrl || 'http://127.0.0.1:4100').replace(/\/$/, '');

  async function post(path, body) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(new Error('timeout')), timeoutMs);
    try {
      const res = await fetch(`${base}${path}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify(body),
        signal: ctrl.signal,
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        const msg = data?.erro || data?.error || `HTTP ${res.status}`;
        throw new Error(msg);
      }
      return data;
    } finally {
      clearTimeout(timer);
    }
  }

  return {
    async respond(payload) {
      // payload: { telefone, resumo, mensagem, servicos, imagens, canal, persona }
      // Devolve o envelope inteiro: o remoteAgent precisa de `type`, `name` e
      // `arguments` quando o engine pede uma tool (texto sozinho perderia isso).
      return post('/v1/respond', payload);
    },
    async run(payload) {
      // Compatibilidade: atalho que devolve só o texto.
      const data = await post('/v1/respond', payload);
      return data.text || '';
    },
    async summarize(payload) {
      const data = await post('/v1/summarize', payload);
      return data.resumo || '';
    },
    async health() {
      const res = await fetch(`${base}/health`, { signal: AbortSignal.timeout(5000) });
      return res.json();
    },
  };
}
