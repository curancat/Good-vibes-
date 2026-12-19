/** SOMENTE laboratório. Identificadores do cozimento devem vir do servidor.
 * Não controla criação, reaproveitamento de IDs, chaves reais ou abuso.
 */
const ID=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const UID=/^[A-Za-z0-9_-]{1,128}$/;
export function criarSorteioFornalhaLaboratorio(segredo){
 if(!(segredo instanceof Uint8Array)||segredo.length<32||segredo.length>64)throw Error('Segredo inválido');
 const chave=crypto.subtle.importKey('raw',new Uint8Array(segredo),{name:'HMAC',hash:'SHA-256'},false,['sign']);
 return async ({uid,cozimentoId})=>{
  if(typeof uid!=='string'||!UID.test(uid)||typeof cozimentoId!=='string'||!ID.test(cozimentoId))throw Error('Identidade inválida');
  const mensagem=new TextEncoder().encode(JSON.stringify(['gv-fornalha-laboratorio-v1',uid,cozimentoId]));
  const assinatura=await crypto.subtle.sign('HMAC',await chave,mensagem);return new DataView(assinatura).getUint32(0,false)/0x100000000;
 };
}
