/** Experimento isolado, não usar com segredo de produção ou dados reais.
 * Chave fictícia mantida no servidor e domínio separado para o laboratório.
 * Mesma chave e identidade da operação => mesmos quatro valores entre chamadas.
 * Identidades diferentes não são garantia de resultados diferentes.
 */
export function criarSorteioTrabalhoLaboratorio(segredo){
 if(!(segredo instanceof Uint8Array)||segredo.length<32||segredo.length>64)throw Error('Segredo de laboratório inválido');
 const copia=new Uint8Array(segredo);
 const chave=crypto.subtle.importKey('raw',copia,{name:'HMAC',hash:'SHA-256'},false,['sign']);
 return async function sorteios({uid,jobId,operacaoId}){
  if(typeof uid!=='string'||typeof jobId!=='string'||typeof operacaoId!=='string')throw Error('Operação inválida');
  const bytes=new TextEncoder().encode(JSON.stringify(['gv-trabalho-laboratorio-v1',uid,jobId,operacaoId]));
  const signature=await crypto.subtle.sign('HMAC',await chave,bytes);
  const view=new DataView(signature);
  return Object.freeze([0,4,8,12].map(offset=>view.getUint32(offset,false)/0x100000000));
 };
}
