/** Roteador SOMENTE para laboratório. Não implanta nem protege produção.
 * Faltam limites de taxa, política de operação, IAM e validações reais.
 */
import {parseBodyExperimental} from './rotas-experimentais.mjs';
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const json=(body,status=200)=>new Response(JSON.stringify(body),{status,headers:{'content-type':'application/json; charset=utf-8','cache-control':'no-store','x-content-type-options':'nosniff'}});
export function criarRotasManuaisExperimentais({service,origin,bodyTimeoutMs=5000}) {
 if(!service||!['reservar','meuPedido','pedidoOperador','direitos','conceder','revisar'].every(k=>typeof service[k]==='function')||typeof origin!=='string'||!Number.isSafeInteger(bodyTimeoutMs)||bodyTimeoutMs<1||bodyTimeoutMs>5000)throw Error('Configuração inválida');
 let allowed;try {allowed=new URL(origin);}catch{throw Error('Configuração inválida');}
 if(allowed.origin!==origin||allowed.protocol!=='https:'||allowed.username||allowed.password)throw Error('Configuração inválida');
 return async function handle(request){
  if(request.headers.get('origin')!==origin)return json({erro:'Indisponível'},403);
  function cors(response) {
   response.headers.set('access-control-allow-origin',origin);
   response.headers.set('vary','Origin');
   return response;
  }
  const {pathname,search}=new URL(request.url);
  const routes={'/manual-test/orders':'reservar','/manual-test/my-order':'meuPedido','/manual-test/operator-order':'pedidoOperador','/manual-test/rights':'direitos','/manual-test/approve':'conceder','/manual-test/review':'revisar'};
  const method=routes[pathname];
  if(!method||search)return cors(json({erro:'Não encontrado'},404));
  if(request.method==='OPTIONS') {
   const headers=(request.headers.get('access-control-request-headers')||'').toLowerCase().split(',').map(x=>x.trim()).filter(Boolean);
   if(request.headers.get('access-control-request-method')!=='POST'||headers.some(x=>!['authorization','content-type'].includes(x)))return cors(json({erro:'Indisponível'},403));
   const response=new Response(null,{status:204,headers:{'access-control-allow-methods':'POST','access-control-allow-headers':'authorization, content-type','cache-control':'no-store'}});
   return cors(response);
  }
  if(request.method!=='POST')return cors(json({erro:'Não encontrado'},404));
  const auth=/^Bearer ([A-Za-z0-9_.-]{1,16384})$/.exec(request.headers.get('authorization')||'');
  if(!auth)return cors(json({erro:'Autenticação necessária'},401));
  let data;
  try {
   data=await parseBodyExperimental(request,bodyTimeoutMs);
   const expected={reservar:'orderId,selection',meuPedido:'orderId',pedidoOperador:'orderId',direitos:'',conceder:'orderId,referencia',revisar:'motivo,orderId'}[method];
   if(!data||typeof data!=='object'||Array.isArray(data)||Object.keys(data).sort().join(',')!==expected||(method!=='direitos'&&(typeof data.orderId!=='string'||!UUID.test(data.orderId))))throw Error('dados');
  } catch {return cors(json({erro:'Pedido inválido'},400));}
  try {
   const result=await service[method]({...data,token:auth[1]});
   return cors(json(method==='direitos'?{direitos:result}:method==='conceder'||method==='revisar'?{resultado:result}:result));
  }catch{return cors(json({erro:'Operação indisponível'},503));}
 };
}
