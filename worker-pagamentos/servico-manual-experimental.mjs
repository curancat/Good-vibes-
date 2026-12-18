/** Composição de laboratório sem transporte HTTP. Não implantar nem usar em produção.
 * A configuração e as dependências são exclusivamente do servidor confiável.
 * A verificação Firebase ainda depende de confirmação dos campos do lookup real.
 */
import {verificarSessaoFirebase} from './firebase-sessao.mjs';
import {criarAutorizadorOperadorExperimental} from './autorizacao-operador-experimental.mjs';
import {reservarPedidoManualExperimental} from './pedido-manual-experimental.mjs';
import {concederManualExperimental} from './concessao-manual-experimental.mjs';

export function criarServicoManualExperimental({projectId,apiKey,uidOperador,storePedido,storeConcessao,consultarDireitos,fetcher=fetch,now}) {
 if(typeof projectId!=='string'||!projectId || typeof apiKey!=='string'||!apiKey || typeof fetcher!=='function'||!storePedido||!storeConcessao||typeof consultarDireitos!=='function') throw Error('Configuração inválida');
 const verificarSessao=idToken=>verificarSessaoFirebase({idToken,projectId,apiKey,fetcher,...(now===undefined?{}:{now})});
 const autorizar=criarAutorizadorOperadorExperimental({uidAutorizado:uidOperador,verificarSessao});
 return Object.freeze({
  reservar({token,orderId,selection}) {
   return reservarPedidoManualExperimental({token,orderId,selection,verificarSessao,store:storePedido});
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
