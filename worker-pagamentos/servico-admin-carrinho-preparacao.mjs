/** Composição em preparação, sem rota ou implantação e sem credenciais reais.
 * A claim usada para mostrar o ícone NÃO autoriza. O UID autorizado e o
 * verificador de sessão vêm exclusivamente da configuração privada do servidor.
 * Persistência deve reler, recotar, verificar pedido e gravar atomicamente; este
 * serviço não prova Pix, nem torna a economia atual segura.
 */
import {criarAutorizadorOperadorExperimental} from './autorizacao-operador-experimental.mjs';
import {planejarCarrinhoExperimental} from './plano-carrinho-experimental.mjs';
import {cotarEconomiaPreparacao} from './catalogo-economia-preparacao.mjs';
const ID=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const REF=/^[A-Za-z0-9_-]{8,128}$/;
export function criarServicoAdminCarrinhoPreparacao({uidAutorizado,verificarSessao,store,now}) {
 if(!store||typeof store.getOrder!=='function'||typeof store.confirmarAtomico!=='function')throw Error('Configuração inválida');
 const autorizar=criarAutorizadorOperadorExperimental({uidAutorizado,verificarSessao,...(now===undefined?{}:{now})});
 async function carregar(orderId){
  const pedido=await store.getOrder(orderId);
  if(!pedido||pedido.orderId!==orderId||!['reservado','confirmado','revisao'].includes(pedido.status))throw Error('Pedido indisponível');
  const normalized={...pedido,status:'reservado'};
  // Recalcula do catálogo confiável; materiais reais permanecem bloqueados.
  planejarCarrinhoExperimental(normalized);
  const quote=cotarEconomiaPreparacao(pedido.itens);
  return Object.freeze({orderId:pedido.orderId,uid:pedido.uid,status:pedido.status,moeda:'BRL',valorCentavos:quote.valorCentavos,itens:quote.itens});
 }
 return Object.freeze({
  async consultar({token,orderId}){
   if(typeof orderId!=='string'||!ID.test(orderId))throw Error('Pedido indisponível');
   await autorizar(token);
   return carregar(orderId);
  },
  async liberar({token,orderId,referencia}){
   if(typeof orderId!=='string'||!ID.test(orderId)||typeof referencia!=='string'||!REF.test(referencia))throw Error('Pedido indisponível');
   const operador=await autorizar(token),pedido=await carregar(orderId);
   if(pedido.status==='revisao')throw Error('Pedido indisponível');
   // O adaptador PRECISA reler e recotar dentro da operação atômica. A consulta
   // anterior não impede alteração entre a leitura e a gravação (TOCTOU).
   const result=await store.confirmarAtomico({orderId,operador:operador.uid,referencia});
   if(!['aplicado','ja_aplicado'].includes(result))throw Error('Entrega não confirmada');
   return result;
  }
 });
}
