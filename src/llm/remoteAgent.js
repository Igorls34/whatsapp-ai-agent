/**
 * Agente remoto: delega a decisão ao serviço whatsapp-ai-agent-engine via HTTP.
 * O loop de tool-calling roda AQUI no backend (que tem acesso ao DB/WhatsApp),
 * mantendo o agente stateless e integrável com qualquer IA.
 */
import { buildToolResultMessage } from './toolProtocol.js';

const MAX_ROUNDS = 6;

export function createRemoteAgent({ client, executor, personaLoader }) {
  const runTool = typeof executor === 'function' ? executor : (name, args) => executor.execute(name, args);

  async function run({ telefone, resumo, mensagem, servicos, imagens, canal = 'whatsapp' }) {
    let turno = mensagem;
    let persona = null;
    try { persona = personaLoader ? personaLoader() : null; } catch { persona = null; }

    for (let round = 0; round < MAX_ROUNDS; round++) {
      const resp = await client.respond({ telefone, resumo, mensagem: turno, servicos, imagens, canal, persona });
      if (!resp) return 'Estou sem resposta no momento. Quer que eu chame o responsável pra te atender?';
      if (resp.type === 'tool_call' && resp.name) {
        const result = await runTool(resp.name, { ...(resp.arguments || {}), telefone });
        turno = `${buildToolResultMessage(resp.name, result)}\n\nContinue, por favor.`;
        continue;
      }
      // text
      const text = resp.text || (typeof resp === 'string' ? resp : '');
      return text || 'Estou sem resposta no momento. Quer que eu chame o responsável pra te atender?';
    }
    return 'Parece que não consegui concluir isso agora. Quer que eu chame o responsável pra te atender?';
  }

  return { run };
}
