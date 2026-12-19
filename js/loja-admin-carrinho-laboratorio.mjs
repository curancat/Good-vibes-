/** Modelo isolado de painel para pedidos mistos fictícios; sem interface, rede,
 * autorização, comprovação de Pix, histórico persistente ou concessão real.
 * O servidor deve autenticar, autorizar, recotar, confirmar conta e atomizar.
 */
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const UID=/^[A-Za-z0-9_-]{1,128}$/,REF=/^[A-Za-z0-9_-]{8,128}$/,MAT=/^[\p{L}\p{N}_-]{1,64}$/u;
const signs=new Set(['aries','touro','gemeos','cancer','leao','virgem','libra','escorpiao','sagitario','capricornio','aquario','peixes']);
export function validarResumoAdmin(record,id) {
 if(!record||typeof record!=='object'||Array.isArray(record)||record.orderId!==id||typeof record.uid!=='string'||!UID.test(record.uid)||!['reservado','confirmado','revisao'].includes(record.status)||record.moeda!=='BRL'||!Number.isSafeInteger(record.valorCentavos)||record.valorCentavos<1||!Array.isArray(record.itens)||record.itens.length<1||record.itens.length>24)throw Error('Pedido inválido');
 const seen=new Set(),seenSigns=new Set();
 const itens=record.itens.map(line=>{
  if(!line||typeof line!=='object'||Array.isArray(line))throw Error('Item inválido');
  if(line.produto==='gold'||line.produto==='material') {
   if(!Number.isSafeInteger(line.quantidade)||line.quantidade<1||line.quantidade>1000000)throw Error('Quantidade inválida');
   const key=line.produto==='gold'?'gold':`material:${line.materialId}`;
   if(line.produto==='material'&&(typeof line.materialId!=='string'||!MAT.test(line.materialId)))throw Error('Material inválido');
   if(seen.has(key))throw Error('Item repetido');seen.add(key);
   return Object.freeze(line.produto==='gold'?{produto:'gold',quantidade:line.quantidade}:{produto:'material',materialId:line.materialId,quantidade:line.quantidade});
  }
  if(!['tema','tema_trilha','pacote'].includes(line.produto)||!Array.isArray(line.signos)||(line.produto==='pacote'?line.signos.length<3||line.signos.length>7:line.signos.length!==1))throw Error('Tema inválido');
  for(const sign of line.signos){if(typeof sign!=='string'||!signs.has(sign)||seenSigns.has(sign))throw Error('Signo inválido');seenSigns.add(sign);}
  return Object.freeze({produto:line.produto,signos:Object.freeze([...line.signos])});
 });
 return Object.freeze({orderId:id,uid:record.uid,status:record.status,moeda:'BRL',valorCentavos:record.valorCentavos,itens:Object.freeze(itens)});
}
export function criarAdminCarrinhoLaboratorio({consultar,liberar,onChange}) {
 if(typeof consultar!=='function'||typeof liberar!=='function'||typeof onChange!=='function')throw Error('Configuração inválida');
 let ticket=0,atual=null,ocupado=false;
 const publicar=status=>onChange(Object.freeze({status,pedido:atual}));
 return Object.freeze({
  limpar(){ticket++;atual=null;ocupado=false;publicar('vazio');},
  async buscar(orderId){
   if(typeof orderId!=='string'||!UUID.test(orderId)||ocupado)throw Error('Pedido inválido ou operação em andamento');
   const version=++ticket;atual=null;ocupado=true;publicar('consultando');
   try{const record=await consultar(orderId);if(version!==ticket)return;atual=validarResumoAdmin(record,orderId);ocupado=false;publicar('encontrado');}
   catch{if(version!==ticket)return;ocupado=false;atual=null;publicar('erro');throw Error('Consulta indisponível');}
  },
  async confirmar({referencia,conferiPix,conferiConta}) {
   if(ocupado||!atual||atual.status!=='reservado'||conferiPix!==true||conferiConta!==true||typeof referencia!=='string'||!REF.test(referencia))throw Error('Conferência necessária');
   const version=ticket,id=atual.orderId;ocupado=true;publicar('liberando');
   try{
    const result=await liberar({orderId:id,referencia});if(version!==ticket)return;
    if(!['aplicado','ja_aplicado'].includes(result))throw Error('Resposta inválida');
    atual=Object.freeze({...atual,status:'confirmado'});ocupado=false;publicar('liberado');
   }catch{if(version!==ticket)return;ocupado=false;atual=null;publicar('erro');throw Error('Liberação não confirmada; consulte novamente');}
  }
 });
}
