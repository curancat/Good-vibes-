/** Composição de laboratório sem transporte HTTP. Não implantar nem usar em produção.
 * A configuração e as dependências são exclusivamente do servidor confiável.
 * A verificação Firebase ainda depende de confirmação dos campos do lookup real.
 */
import {verificarSessaoFirebase} from './firebase-sessao.mjs';
import {criarAutorizadorOperadorExperimental} from './autorizacao-operador-experimental.mjs';
import {reservarPedidoManualExperimental} from './pedido-manual-experimental.mjs';
import {concederManualExperimental} from './concessao-manual-experimental.mjs';
import {quote} from './worker.mjs';
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
async function pedidoSeguro(store,orderId) {
 if(typeof orderId!=='string'||!UUID.test(orderId)) throw Error('Pedido indisponível');
 const p=await store.getOrder(orderId);
 if(!p||p.orderId!==orderId||typeof p.uid!=='string'||!p.uid||p.uid.length>128||!['reservado','confirmado','revisao'].includes(p.status)||p.providerOrderId) throw Error('Pedido indisponível');
 const q=quote({produto:p.produto,signos:p.signos});
 if(p.valorCentavos!==q.valorCentavos||p.moeda!==q.moeda) throw Error('Pedido indisponível');
 return {orderId:p.orderId,uid:p.uid,produto:q.produto,signos:q.signos,valorCentavos:q.valorCentavos,moeda:q.moeda,status:p.status};
}

export function criarServicoManualExperimental({projectId,apiKey,uidOperador,storePedido,storeConcessao,storeRevisao,consultarDireitos,fetcher=fetch,now}) {
 if(typeof projectId!=='string'||!projectId || typeof apiKey!=='string'||!apiKey || typeof fetcher!=='function'||!storePedido||!storeConcessao||!storeRevisao||typeof storeRevisao.revisar!=='function'||typeof consultarDireitos!=='function') throw Error('Configuração inválida');
 const verificarSessao=idToken=>verificarSessaoFirebase({idToken,projectId,apiKey,fetcher,...(now===undefined?{}:{now})});
 const autorizar=criarAutorizadorOperadorExperimental({uidAutorizado:uidOperador,verificarSessao,...(now===undefined?{}:{now:()=>now})});
 return Object.freeze({
  reservar({token,orderId,selection}) {
   return reservarPedidoManualExperimental({token,orderId,selection,verificarSessao,store:storePedido});
  },
  async meuPedido({token,orderId}) {
   const identity=await verificarSessao(token);
   const pedido=await pedidoSeguro(storeConcessao,orderId);
   if(identity.uid!==pedido.uid) throw Error('Pedido indisponível');
   return pedido;
  },
  async pedidoOperador({token,orderId}) {
   await autorizar(token);
   return pedidoSeguro(storeConcessao,orderId);
  },
  async revisar({token,orderId,motivo}) {
   const identity=await autorizar(token);
   const pedido=await pedidoSeguro(storeConcessao,orderId);
   return storeRevisao.revisar({pedido,operador:identity.uid,motivo});
  },
  async direitos({token}) {
   const identity=await verificarSessao(token);
   // Nunca aceitar UID de entrada: somente o ID autenticado pode ser consultado.
   return consultarDireitos(identity.uid);
  },
  conceder({token,orderId,referencia}) {
   return concederManualExperimental({credencialOperador:token,orderId,referencia,autorizar,store:storeConcessao});
  }
 });
}
