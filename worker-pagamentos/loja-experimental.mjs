/** Composição de laboratório. NÃO é um Worker publicável.
 * fetcher obrigatório e injetado: testes devem simular todas as redes.
 * Não usar credenciais verdadeiras nem expor estas rotas; ainda não há
 * isolamento de ambiente, revogação de usuário, controle de abuso ou CORS.
 */
import {criarTokenServico} from './google-oauth.mjs';
import {verifyFirebaseIdToken} from './firebase-auth.mjs';
import {firestoreOrderStore} from './firestore-pedidos.mjs';
import {firestoreConfirmationStore} from './firestore-confirmacao.mjs';
import {prepareCheckout} from './checkout-service.mjs';
import {consultarDireitos} from './consulta-direitos.mjs';
import {processTestWebhook} from './webhook-service.mjs';
import {criarRotasExperimentais} from './rotas-experimentais.mjs';

export function montarLojaExperimental({projectId,clientEmail,privateKey,mpToken,webhookSecret,sellerId,fetcher}) {
 if(typeof fetcher!=='function' || typeof mpToken!=='string' || !mpToken || /[\r\n]/.test(mpToken) || typeof webhookSecret!=='string' || !webhookSecret || typeof sellerId!=='string' || !/^\d+$/.test(sellerId)) throw new Error('Configuração inválida');
 const getAccessToken=criarTokenServico({clientEmail,privateKey,fetcher});
 const config={projectId,getAccessToken,fetcher};
 const orders=firestoreOrderStore(config), fulfillment=firestoreConfirmationStore(config);
 return criarRotasExperimentais({
  verifyToken:token=>verifyFirebaseIdToken(token,projectId,{fetcher}),
  checkout:args=>prepareCheckout({...args,store:orders,accessToken:mpToken,fetcher}),
  rights:uid=>consultarDireitos({...config,uid}),
  webhook:request=>processTestWebhook({request,secret:webhookSecret,accessToken:mpToken,sellerId,store:fulfillment,fetcher})
 });
}
