/** Fundação SEM pagamentos. Nenhuma credencial, chamada externa ou liberação de itens. */
export const SIGNS = Object.freeze(['aries', 'touro', 'gemeos', 'cancer', 'leao', 'virgem', 'libra', 'escorpiao', 'sagitario', 'capricornio', 'aquario', 'peixes']);
const PRICES = Object.freeze({ tema: 300, tema_trilha: 400, pacote: 1000 });

export function quote(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input) || Object.keys(input).some(k => !['produto', 'signos'].includes(k))) throw new Error('Dados inválidos');
  const { produto, signos } = input;
  if (!Object.hasOwn(PRICES, produto) || !Array.isArray(signos) || signos.some(s => typeof s !== 'string' || !SIGNS.includes(s)) || new Set(signos).size !== signos.length) throw new Error('Produto ou signos inválidos');
  if (produto === 'pacote' ? signos.length < 3 || signos.length > 7 : signos.length !== 1) throw new Error('Quantidade de signos inválida');
  return { produto, signos: [...signos], valorCentavos: PRICES[produto], moeda: 'BRL', disponivelParaCompra: false };
}

const json = (body, status = 200) => new Response(JSON.stringify(body), {status, headers: {'content-type':'application/json; charset=utf-8','cache-control':'no-store','x-content-type-options':'nosniff'}});
export default {
  async fetch(request) {
    const url = new URL(request.url);
    if (request.method === 'GET' && url.pathname === '/health') return json({ status: 'preparacao', pagamentos: false });
    // Estimativa sem identificação de comprador, sem cobrança, e sem acesso ao Firestore.
    if (request.method === 'POST' && url.pathname === '/quote') {
      if (!(request.headers.get('content-type') || '').toLowerCase().startsWith('application/json')) return json({ erro: 'Envie JSON.' }, 415);
      if (Number(request.headers.get('content-length') || 0) > 4096) return json({ erro: 'Dados muito grandes.' }, 413);
      try {
        const text = await request.text();
        if (new TextEncoder().encode(text).length > 4096) return json({ erro: 'Dados muito grandes.' }, 413);
        return json(quote(JSON.parse(text)));
      } catch { return json({ erro: 'Produto ou seleção inválida.' }, 400); }
    }
    return json({ erro: 'Indisponível. Pagamentos ainda não foram ativados.' }, 404);
  }
};
