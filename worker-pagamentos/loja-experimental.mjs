/** Composição de laboratório. NÃO é um Worker publicável.
 * fetcher obrigatório e injetado: testes devem simular todas as redes.
 * Não usar credenciais verdadeiras nem expor estas rotas; ainda não há
 * isolamento de ambiente, validação real de revogação, controle de abuso ou CORS.
 */
import {criarTokenServico} from './google-oauth.mjs';
import {verificarSessaoFirebase} from './firebase-sessao.mjs';
import {firestoreOrderStore} from './firestore-pedidos.mjs';
import {firestoreConfirmationStore} from './firestore-confirmacao.mjs';
import {firestoreVinculoOrder} from './firestore-vinculo-order.mjs';
import {prepareCheckout} from './checkout-service.mjs';
import {consultarDireitos} from './consulta-direitos.mjs';
import {processTestWebhook} from './webhook-service.mjs';
import {criarRotasExperimentais} from './rotas-experimentais.mjs';

export function montarLojaExperimental({projectId,clientEmail,privateKey,mpToken,webhookSecret,sellerId,applicationId,apiKey,fetcher}) {
 // Trava de laboratório, não é autenticação nem prova de isolamento real.
 if(typeof projectId!=='string' || !/^demo-[a-z0-9][a-z0-9-]{0,22}[a-z0-9]$/.test(projectId) ||
    clientEmail!==`service@${projectId}.iam.gserviceaccount.com` ||
    typeof fetcher!=='function' || apiKey!=='simulado-chave' || typeof mpToken!=='string' || !/^simulado-[a-z0-9-]{1,64}$/.test(mpToken) ||
    typeof webhookSecret!=='string' || !/^simulado-[a-z0-9-]{1,64}$/.test(webhookSecret) ||
    typeof sellerId!=='string' || !/^\d+$/.test(sellerId) || typeof applicationId!=='string' || !/^\d{1,32}$/.test(applicationId)) throw new Error('Configuração inválida para laboratório');
 const getAccessToken=criarTokenServico({clientEmail,privateKey,fetcher});
 const config={projectId,getAccessToken,fetcher};
 const orders=firestoreOrderStore(config), fulfillment=firestoreConfirmationStore(config), linkOrder=firestoreVinculoOrder(config);
 return criarRotasExperimentais({
  verifyToken:idToken=>verificarSessaoFirebase({idToken,projectId,apiKey,fetcher}),
  checkout:args=>prepareCheckout({...args,store:orders,accessToken:mpToken,fetcher,linkOrder}),
  rights:uid=>consultarDireitos({...config,uid}),
  webhook:request=>processTestWebhook({request,secret:webhookSecret,accessToken:mpToken,sellerId,applicationId,store:fulfillment,fetcher})
 });
}
