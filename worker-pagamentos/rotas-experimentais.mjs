/** Roteador para testes com dependências injetadas. NÃO é o Worker publicado.
 * Não configurar credenciais reais nem expor esta função à internet: ainda
 * faltam controles de abuso, revogação de sessão e validação das APIs reais.
 */
import { quote, SIGNS } from './worker.mjs';
import { SessaoInvalida } from './firebase-auth.mjs';
const MAX_BODY = 4096;
const WEBHOOK_CODES=new Map(Object.entries({invalid_request:400,invalid_event:400,invalid_signature:401,order_not_found:404,invalid_reference:422,provider_mismatch:422,inconsistent:422,awaiting_link:503,manual_review_required:503,retry_later:503,pending:200,reviewed:200,already_reviewed:200,applied:200,already_applied:200}));
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const json = (body, status=200) => new Response(JSON.stringify(body), {status,headers:{'content-type':'application/json; charset=utf-8','cache-control':'no-store','x-content-type-options':'nosniff'}});
export async function parseBodyExperimental(request, timeoutMs) {
  if (!/^application\/json(?:\s*;|\s*$)/i.test(request.headers.get('content-type') || '')) throw new Error('content_type');
  const length=request.headers.get('content-length');
  if (length && (!/^\d+$/.test(length) || Number(length)>MAX_BODY)) throw new Error('body_size');
  if (!request.body) throw new Error('body');
  const reader=request.body.getReader(); let bytes=0, timer, completed=false; const chunks=[];
  const timeout=new Promise(resolve=>{timer=setTimeout(()=>resolve({timeout:true}),timeoutMs);});
  try {
    while (true) {
      const part=await Promise.race([reader.read(),timeout]);
      if(part.timeout) throw new Error('body_timeout');
      if(part.done) {completed=true;break;}
      if(!Number.isSafeInteger(part.value?.byteLength)) throw new Error('body');
      bytes+=part.value.byteLength;
      if(bytes>MAX_BODY) throw new Error('body_size');
      chunks.push(part.value);
    }
  } finally {
    clearTimeout(timer);
    if(!completed) reader.cancel().catch(()=>{});
    try {reader.releaseLock();} catch {}
  }
  const combined=new Uint8Array(bytes); let pos=0;
  for(const chunk of chunks) {combined.set(chunk,pos);pos+=chunk.byteLength;}
  return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(combined));
}
export function criarRotasExperimentais({verifyToken,checkout,rights,webhook}, {bodyTimeoutMs=5000}={}) {
  if (!Number.isSafeInteger(bodyTimeoutMs) || bodyTimeoutMs<1 || bodyTimeoutMs>5000) throw new Error('Configuração inválida');
  if (![verifyToken,checkout,rights,webhook].every(f=>typeof f==='function')) throw new Error('Dependências ausentes');
  return async function handle(request) {
    const path=new URL(request.url).pathname;
    if(path==='/test/webhook' && request.method==='POST') {
      try {
        const result=await webhook(request);
        if(!result || !WEBHOOK_CODES.has(result.code) || WEBHOOK_CODES.get(result.code)!==result.status) throw new Error('Resposta inválida');
        return json({code:result.code},result.status);
      } catch {return json({erro:'Serviço indisponível'},503);}
    }
    if (!((path==='/test/checkout' && request.method==='POST') || (path==='/test/rights' && request.method==='GET'))) return json({erro:'Não encontrado'},404);
    const auth=request.headers.get('authorization') || '';
    const match=/^Bearer ([A-Za-z0-9_.-]+)$/.exec(auth);
    if(!match || match[1].length>16384) return json({erro:'Autenticação necessária'},401);
    let identity;
    try {identity=await verifyToken(match[1]);} catch (error) {
      return error instanceof SessaoInvalida ? json({erro:'Autenticação inválida'},401) : json({erro:'Serviço indisponível'},503);
    }
    if(typeof identity?.uid!=='string' || !identity.uid || identity.uid.length>128) return json({erro:'Serviço indisponível'},503);
    if(path==='/test/rights') {
      try {
        const data=await rights(identity.uid);
        if(!data || typeof data!=='object' || Array.isArray(data)) throw new Error('Resposta inválida');
        const clean=Object.create(null);
        for(const [sign,value] of Object.entries(data)) {
          if(!SIGNS.includes(sign) || !value || typeof value!=='object' || Array.isArray(value) || value.tema!==true || typeof value.trilha!=='boolean') throw new Error('Resposta inválida');
          clean[sign]={tema:true,trilha:value.trilha};
        }
        return json({direitos:clean});
      } catch {return json({erro:'Serviço indisponível'},503);}
    }
    let input;
    try {
      input=await parseBodyExperimental(request,bodyTimeoutMs);
      if(!input || typeof input!=='object' || Array.isArray(input) || Object.keys(input).sort().join(',')!=='orderId,selection' || typeof input.orderId!=='string' || !UUID.test(input.orderId)) throw new Error('dados');
      quote(input.selection);
    } catch {return json({erro:'Pedido inválido'},400);}
    try {
      const result=await checkout({uid:identity.uid,orderId:input.orderId.toLowerCase(),selection:input.selection});
      if(!result || result.orderId!==input.orderId.toLowerCase() || typeof result.providerOrderId!=='string' || !/^ORD[A-Za-z0-9_-]{1,125}$/.test(result.providerOrderId) || typeof result.checkoutUrl!=='string') throw new Error('Resposta inválida');
      const url=new URL(result.checkoutUrl);
      if(url.protocol!=='https:' || url.hostname!=='www.mercadopago.com.br' || url.username || url.password || url.port) throw new Error('Resposta inválida');
      return json({orderId:result.orderId,providerOrderId:result.providerOrderId,checkoutUrl:url.href});
    } catch {return json({erro:'Serviço indisponível'},503);}
  };
}
