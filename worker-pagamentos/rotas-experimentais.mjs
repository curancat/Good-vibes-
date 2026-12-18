/** Roteador para testes com dependências injetadas. NÃO é o Worker publicado.
 * Não configurar credenciais reais nem expor esta função à internet: ainda
 * faltam controles de abuso, revogação de sessão e validação das APIs reais.
 */
import { quote } from './worker.mjs';
const MAX_BODY = 4096;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const json = (body, status=200) => new Response(JSON.stringify(body), {status,headers:{'content-type':'application/json; charset=utf-8','cache-control':'no-store','x-content-type-options':'nosniff'}});
async function parseBody(request) {
  if (!/^application\/json(?:\s*;|\s*$)/i.test(request.headers.get('content-type') || '')) throw new Error('content_type');
  const length=request.headers.get('content-length');
  if (length && (!/^\d+$/.test(length) || Number(length)>MAX_BODY)) throw new Error('body_size');
  if (!request.body) throw new Error('body');
  const reader=request.body.getReader(); let bytes=0; const chunks=[];
  try {
    while (true) {
      const {done,value}=await reader.read(); if(done) break;
      bytes+=value.byteLength;
      if(bytes>MAX_BODY) { await reader.cancel(); throw new Error('body_size'); }
      chunks.push(value);
    }
  } finally { reader.releaseLock(); }
  const combined=new Uint8Array(bytes); let pos=0;
  for(const chunk of chunks) {combined.set(chunk,pos);pos+=chunk.byteLength;}
  return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(combined));
}
export function criarRotasExperimentais({verifyToken,checkout,rights,webhook}) {
  if (![verifyToken,checkout,rights,webhook].every(f=>typeof f==='function')) throw new Error('Dependências ausentes');
  return async function handle(request) {
    const path=new URL(request.url).pathname;
    if(path==='/test/webhook' && request.method==='POST') {
      try {
        const result=await webhook(request);
        if(!result || !Number.isInteger(result.status) || result.status<200 || result.status>599 || typeof result.code!=='string') throw new Error('Resposta inválida');
        return json({code:result.code},result.status);
      } catch {return json({erro:'Serviço indisponível'},503);}
    }
    if (!((path==='/test/checkout' && request.method==='POST') || (path==='/test/rights' && request.method==='GET'))) return json({erro:'Não encontrado'},404);
    const auth=request.headers.get('authorization') || '';
    const match=/^Bearer ([A-Za-z0-9_.-]+)$/.exec(auth);
    if(!match || match[1].length>16384) return json({erro:'Autenticação necessária'},401);
    let identity;
    try {identity=await verifyToken(match[1]);} catch {return json({erro:'Autenticação inválida'},401);}
    if(typeof identity?.uid!=='string' || !identity.uid || identity.uid.length>128) return json({erro:'Autenticação inválida'},401);
    if(path==='/test/rights') {
      try {return json({direitos:await rights(identity.uid)});} catch {return json({erro:'Serviço indisponível'},503);}
    }
    let input;
    try {
      input=await parseBody(request);
      if(!input || typeof input!=='object' || Array.isArray(input) || Object.keys(input).sort().join(',')!=='orderId,selection' || typeof input.orderId!=='string' || !UUID.test(input.orderId)) throw new Error('dados');
      quote(input.selection);
    } catch {return json({erro:'Pedido inválido'},400);}
    try {
      const result=await checkout({uid:identity.uid,orderId:input.orderId.toLowerCase(),selection:input.selection});
      return json(result);
    } catch {return json({erro:'Serviço indisponível'},503);}
  };
}
