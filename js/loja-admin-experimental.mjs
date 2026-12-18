/** Modelo para futura interface administrativa. Isolado, não autoriza operador:
 * a validação de sessão, permissão e idempotência deve ocorrer no servidor.
 * Comprovante, mensagem e este modelo NÃO comprovam pagamento nem identidade.
 */
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const REF=/^[A-Za-z0-9_-]{8,128}$/;
export function criarAdminLojaExperimental({consultar,conceder,onChange}) {
 if(typeof consultar!=='function'||typeof conceder!=='function'||typeof onChange!=='function')throw Error('Configuração inválida');
 let generation=0,pedido=null,ocupado=false;
 const publish=(status,record=null)=>onChange(Object.freeze({status,pedido:record}));
 return Object.freeze({
  limpar() {generation++;pedido=null;ocupado=false;publish('vazio');},
  async buscar(orderId) {
   if(typeof orderId!=='string'||!UUID.test(orderId)||ocupado)throw Error('Pedido inválido ou operação em andamento');
   const ticket=++generation;pedido=null;ocupado=true;publish('consultando');
   try {
    const record=await consultar(orderId);
    if(ticket!==generation)return;
    if(!record||record.orderId!==orderId||typeof record.uid!=='string'||!record.uid||!['reservado','confirmado','revisao'].includes(record.status))throw Error('Pedido inválido');
    // Isola a apresentação de alterações no objeto retornado pelo transporte.
    pedido=Object.freeze({...record,signos:Object.freeze([...record.signos])});
    ocupado=false;publish('encontrado',pedido);
   }catch(e){if(ticket!==generation)return;ocupado=false;pedido=null;publish('erro');throw Error('Consulta indisponível');}
  },
  async liberar({referencia,conferiPix,conferiConta}) {
   if(ocupado||!pedido||pedido.status!=='reservado'||conferiPix!==true||conferiConta!==true||typeof referencia!=='string'||!REF.test(referencia))throw Error('Conferência necessária');
   const ticket=generation,orderId=pedido.orderId;ocupado=true;publish('liberando',pedido);
   try {
    const result=await conceder({orderId,referencia});
    if(ticket!==generation)return;
    if(!['aplicado','ja_aplicado'].includes(result))throw Error('Resposta inválida');
    pedido=Object.freeze({...pedido,status:'confirmado'});ocupado=false;publish('liberado',pedido);
   }catch(e){if(ticket!==generation)return;ocupado=false;pedido=null;publish('erro');throw Error('Liberação não confirmada; consulte novamente');}
  }
 });
}
