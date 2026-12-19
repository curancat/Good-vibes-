/** Sorteio fictício por plantio, isolado e não implantável em produção. */
const ID=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const UID=/^[A-Za-z0-9_-]{1,128}$/;
export function criarSorteioFazendaLaboratorio(segredo){
 if(!(segredo instanceof Uint8Array)||segredo.length<32||segredo.length>64)throw Error('Segredo inválido');
 const chave=crypto.subtle.importKey('raw',new Uint8Array(segredo),{name:'HMAC',hash:'SHA-256'},false,['sign']);
 return async ({uid,plantioId,tipo='agua'})=>{
  if(typeof uid!=='string'||!UID.test(uid)||typeof plantioId!=='string'||!ID.test(plantioId)||!['agua','qualidade'].includes(tipo))throw Error('Identidade inválida');
  const mensagem=new TextEncoder().encode(JSON.stringify(tipo==='agua'?['gv-fazenda-laboratorio-v1',uid,plantioId]:['gv-fazenda-qualidade-laboratorio-v1',uid,plantioId]));
  const assinatura=await crypto.subtle.sign('HMAC',await chave,mensagem);return new DataView(assinatura).getUint32(0,false)/0x100000000;
 };
}
