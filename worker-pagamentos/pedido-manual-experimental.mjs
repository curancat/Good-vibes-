/** Registro manual de laboratório; não é rota pública nem autenticação real.
 * A verificação e o armazenamento são dependências confiáveis do servidor.
 * Nunca use UID informado pelo cliente como identidade autenticada.
 */
import {reserveOrder} from './pedidos.mjs';
export async function reservarPedidoManualExperimental({token,orderId,selection,verificarSessao,store}) {
 if(typeof token!=='string'||!token||token.length>16384||typeof verificarSessao!=='function') throw Error('Sessão indisponível');
 const identity=await verificarSessao(token);
 if(typeof identity?.uid!=='string'||!identity.uid||identity.uid.length>128) throw Error('Sessão indisponível');
 const record=await reserveOrder(store,{uid:identity.uid,orderId,selection});
 // Reserva não reconhece pagamento nem concede produto.
 return record;
}
