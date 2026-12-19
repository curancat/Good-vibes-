/** Preparação isolada: NÃO importada pelo GV nem ligada a rotas reais.
 * O backend deve autenticar/revalidar sessão e autorizar o UID privado a cada
 * chamada, recalcular preços e garantir escrita atômica/idempotência. A claim
 * da interface e esta validação de apresentação NÃO concedem autorização.
 */
import {validarResumoAdmin} from './loja-admin-carrinho-laboratorio.mjs';
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const REF=/^[A-Za-z0-9_-]{8,128}$/;
const TOKEN=/^[A-Za-z0-9_.-]{1,16384}$/;
const UID=/^[A-Za-z0-9_-]{1,128}$/;
const MAX_RESPONSE=32768;
export function criarClienteAdminPreparacao({getCurrentUser,transport,timeoutMs=12000}) {
 if(typeof getCurrentUser!=='function'||typeof transport!=='function'||!Number.isSafeInteger(timeoutMs)||timeoutMs<1||timeoutMs>30000)throw Error('Configuração inválida');
 async function send(path,body) {
  const user=getCurrentUser();
  if(!user||typeof user.uid!=='string'||!UID.test(user.uid)||typeof user.getIdToken!=='function')throw Error('Sessão indisponível');
  const controller=new AbortController();let timer,reader;
  const timeout=new Promise((_,reject)=>{timer=setTimeout(()=>{controller.abort();if(reader){try{void Promise.resolve(reader.cancel()).catch(()=>{});}catch{}};reject(Error('Operação indisponível'));},timeoutMs);});
  const operation=(async()=>{
   // Não forçar refresh aqui: refresh não comprova reautenticação recente.
   const token=await user.getIdToken();
   if(controller.signal.aborted||getCurrentUser()!==user||typeof token!=='string'||!TOKEN.test(token))throw Error('Sessão indisponível');
   const response=await transport(path,{method:'POST',headers:{authorization:`Bearer ${token}`,'content-type':'application/json',accept:'application/json'},body:JSON.stringify(body),credentials:'omit',cache:'no-store',redirect:'error',signal:controller.signal});
   if(controller.signal.aborted||getCurrentUser()!==user||!response?.ok||!/^application\/json(?:\s*;|\s*$)/i.test(response.headers?.get('content-type')||''))throw Error('Operação indisponível');
   const length=response.headers.get('content-length');
   if(length!==null&&(!/^\d+$/.test(length)||Number(length)>MAX_RESPONSE))throw Error('Resposta inválida');
   if(!response.body||typeof response.body.getReader!=='function')throw Error('Resposta inválida');
   reader=response.body.getReader();let size=0;const chunks=[];
   try{
    while(true){const {done,value}=await reader.read();if(done)break;if(!(value instanceof Uint8Array))throw Error('Resposta inválida');size+=value.byteLength;if(size>MAX_RESPONSE)throw Error('Resposta inválida');chunks.push(value);}
   }catch(err){try{await reader.cancel();}catch{}throw err;}
   if(controller.signal.aborted||getCurrentUser()!==user)throw Error('Sessão alterada');
   const bytes=new Uint8Array(size);let offset=0;for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.byteLength;}
   const parsed=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));
   if(controller.signal.aborted||getCurrentUser()!==user)throw Error('Sessão alterada');
   return parsed;
  })();
  try{return await Promise.race([operation,timeout]);}catch{throw Error('Operação indisponível; consulte novamente');}finally{clearTimeout(timer);}
 }
 return Object.freeze({
  async consultar(orderId){
   if(typeof orderId!=='string'||!UUID.test(orderId))throw Error('Pedido inválido');
   const result=await send('/api/loja-admin/pedido',{orderId});
   return validarResumoAdmin(result,orderId);
  },
  async liberar({orderId,referencia}){
   if(typeof orderId!=='string'||!UUID.test(orderId)||typeof referencia!=='string'||!REF.test(referencia))throw Error('Pedido inválido');
   const result=await send('/api/loja-admin/liberar',{orderId,referencia});
   if(!result||typeof result!=='object'||Array.isArray(result)||Object.keys(result).join(',')!=='resultado'||!['aplicado','ja_aplicado'].includes(result.resultado))throw Error('Liberação não confirmada; consulte novamente');
   return result.resultado;
  }
 });
}
