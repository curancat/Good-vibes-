/** Cliente de laboratório: NÃO importado pelo app e NÃO habilita compras.
 * Requer transporte injetado, sem domínio ou credenciais configuradas.
 * As permissões e preços definitivos são sempre validados no servidor.
 */
const SIGNS=new Set(['aries','touro','gemeos','cancer','leao','virgem','libra','escorpiao','sagitario','capricornio','aquario','peixes']);
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
function validSelection(selection) {
 if(!selection || typeof selection!=='object' || Array.isArray(selection) || Object.keys(selection).sort().join(',')!=='produto,signos') return false;
 const {produto,signos}=selection;
 return ['tema','tema_trilha','pacote'].includes(produto) && Array.isArray(signos) && signos.every(s=>typeof s==='string'&&SIGNS.has(s)) && new Set(signos).size===signos.length && (produto==='pacote' ? signos.length>=3&&signos.length<=7 : signos.length===1);
}
function validateRights(body) {
 if(!body || typeof body!=='object' || Array.isArray(body) || !body.direitos || typeof body.direitos!=='object' || Array.isArray(body.direitos)) throw new Error('Resposta inválida');
 const rights=Object.create(null);
 for(const [sign,value] of Object.entries(body.direitos)) {
  if(!SIGNS.has(sign) || !value || typeof value!=='object' || Array.isArray(value) || Object.keys(value).sort().join(',')!=='tema,trilha' || value.tema!==true || typeof value.trilha!=='boolean') throw new Error('Resposta inválida');
  rights[sign]={tema:true,trilha:value.trilha};
 }
 return rights;
}
function validateCheckout(body,orderId) {
 if(!body || body.orderId!==orderId.toLowerCase() || typeof body.providerOrderId!=='string' || !/^ORD[A-Za-z0-9_-]{1,125}$/.test(body.providerOrderId) || typeof body.checkoutUrl!=='string') throw new Error('Resposta inválida');
 let url;
 try {url=new URL(body.checkoutUrl);} catch {throw new Error('Resposta inválida');}
 if(url.protocol!=='https:' || url.hostname!=='www.mercadopago.com.br' || url.username || url.password || url.port) throw new Error('Resposta inválida');
 return {orderId:body.orderId,providerOrderId:body.providerOrderId,checkoutUrl:url.href};
}
export function criarClienteLojaExperimental({getCurrentUser,transport}) {
 if(typeof getCurrentUser!=='function' || typeof transport!=='function') throw new Error('Configuração inválida');
 async function send(path,method,body) {
  const user=getCurrentUser();
  if(!user || typeof user.uid!=='string' || !user.uid || typeof user.getIdToken!=='function') throw new Error('Entre na conta');
  const token=await user.getIdToken();
  if(getCurrentUser()!==user) throw new Error('Sessão alterada');
  if(typeof token!=='string' || !/^[A-Za-z0-9_.-]{1,16384}$/.test(token)) throw new Error('Sessão inválida');
  const headers={authorization:`Bearer ${token}`,accept:'application/json'};
  if(body!==undefined) headers['content-type']='application/json';
  const response=await transport(path,{method,headers,credentials:'omit',cache:'no-store',redirect:'error',...(body!==undefined?{body:JSON.stringify(body)}:{})});
  if(getCurrentUser()!==user) throw new Error('Sessão alterada');
  if(!response?.ok) throw new Error('Serviço indisponível');
  const result=await response.json();
  if(getCurrentUser()!==user) throw new Error('Sessão alterada');
  return result;
 }
 return Object.freeze({
  async consultarDireitos() {return validateRights(await send('/test/rights','GET'));},
  async iniciarCheckout({orderId,selection}) {
   if(typeof orderId!=='string' || !UUID.test(orderId) || !validSelection(selection)) throw new Error('Seleção inválida');
   const result=await send('/test/checkout','POST',{orderId:orderId.toLowerCase(),selection:{produto:selection.produto,signos:[...selection.signos]}});
   return validateCheckout(result,orderId);
  }
 });
}
