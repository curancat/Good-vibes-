/** Diagnóstico opcional SOMENTE no projeto fictício fanfic-283fd.
 * Cria registros de laboratório persistentes; não implanta, apaga ou paga nada.
 * Nunca mostre nem registre senhas, tokens, chaves de serviço ou dados de conta.
 */
import {createInterface} from 'node:readline/promises';
import {Writable} from 'node:stream';
import {execFileSync} from 'node:child_process';
import {pathToFileURL} from 'node:url';
import {verificarSessaoFirebase} from '../worker-pagamentos/firebase-sessao.mjs';
import {firestorePedidoManual} from '../worker-pagamentos/firestore-pedido-manual.mjs';
import {firestoreConcessaoManual} from '../worker-pagamentos/firestore-concessao-manual.mjs';
import {firestoreRevisaoManual} from '../worker-pagamentos/firestore-revisao-manual.mjs';
import {consultarDireitos} from '../worker-pagamentos/consulta-direitos.mjs';
import {criarServicoManualExperimental} from '../worker-pagamentos/servico-manual-experimental.mjs';
const projectId='fanfic-283fd';
const JWKS='https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com';
const root=`/v1/projects/${projectId}/databases/(default)/documents`;
const docPath=/^\/(manual_store_orders|store_grants|manual_store_reviews)\/[0-9a-f-]{36}$|^\/manual_pix_references\/[a-f0-9]{64}$/;

/** Defesa adicional: não autoriza outro projeto ou destino, nem redireciona. */
export function transporteTesteManual(baseFetch=fetch) {
 return async (input,options={})=>{
  const u=new URL(input),method=(options.method||'GET').toUpperCase();
  const jwks=u.href===JWKS&&method==='GET';
  const auth=u.origin==='https://identitytoolkit.googleapis.com'&&['/v1/accounts:signInWithPassword','/v1/accounts:lookup'].includes(u.pathname)&&u.searchParams.size===1&&u.searchParams.has('key')&&method==='POST';
  let firestore=false;
  if(u.origin==='https://firestore.googleapis.com'&&u.pathname.startsWith(root)) {
   const suffix=u.pathname.slice(root.length);
   firestore=(method==='GET'&&docPath.test(suffix)&&!u.search)||
    (method==='POST'&&suffix==='/manual_store_orders'&&u.searchParams.size===1&&/^[0-9a-f-]{36}$/.test(u.searchParams.get('documentId')||''))||
    (method==='POST'&&[':commit',':runQuery'].includes(suffix)&&!u.search);
  }
  if(!jwks&&!auth&&!firestore)throw Error('Destino não permitido');
  return baseFetch(u.href,{...options,redirect:'error'});
 };
}
async function entrar({apiKey,email,password,fetcher}) {
 if(typeof apiKey!=='string'||!/^[A-Za-z0-9_-]{1,128}$/.test(apiKey)||!email||!password)throw Error('Dados inválidos');
 const response=await fetcher(`https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=${apiKey}`,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({email,password,returnSecureToken:true})});
 if(!response.ok)throw Error('Entrada indisponível');
 const data=await response.json();
 if(typeof data?.idToken!=='string'||!data.idToken)throw Error('Entrada indisponível');
 const identity=await verificarSessaoFirebase({idToken:data.idToken,projectId,apiKey,fetcher});
 return {token:data.idToken,uid:identity.uid};
}
/** Usa dependências injetáveis para testes; não entrega tokens nem IDs no resultado. */
export async function executarDiagnostico({apiKey,comprador,operador,getAccessToken,fetcher,confirmado,onProgress=()=>{}}) {
 if(confirmado!==true||typeof getAccessToken!=='function'||typeof fetcher!=='function'||typeof onProgress!=='function')throw Error('Confirmação necessária');
 onProgress('entrada_contas');
 const buyer=await entrar({apiKey,...comprador,fetcher}),admin=await entrar({apiKey,...operador,fetcher});
 if(buyer.uid===admin.uid)throw Error('Use contas fictícias diferentes');
 const config={projectId,getAccessToken,fetcher};
 const service=criarServicoManualExperimental({projectId,apiKey,uidOperador:admin.uid,storePedido:firestorePedidoManual(config),storeConcessao:firestoreConcessaoManual(config),storeRevisao:firestoreRevisaoManual(config),consultarDireitos:uid=>consultarDireitos({...config,uid}),fetcher});
 // Apenas contas novas/limpas: não misturar teste com concessões existentes.
 onProgress('conferir_contas_limpas');
 if(Object.keys(await service.direitos({token:buyer.token})).length||Object.keys(await service.direitos({token:admin.token})).length)throw Error('Contas de teste já têm direitos');
 const orderId=crypto.randomUUID(),referencia=`lab_${crypto.randomUUID().replaceAll('-','')}`;
 onProgress('reservar');
 await service.reservar({token:buyer.token,orderId,selection:{produto:'tema_trilha',signos:['peixes']}});
 onProgress('bloqueio_comprador');
 let denied=false;try {await service.conceder({token:buyer.token,orderId,referencia});}catch{denied=true;}
 if(!denied||Object.keys(await service.direitos({token:buyer.token})).length)throw Error('Verificação de bloqueio falhou');
 onProgress('concessao_ficticia');
 if(await service.conceder({token:admin.token,orderId,referencia})!=='aplicado')throw Error('Concessão indisponível');
 onProgress('consulta_direitos');
 const rights=await service.direitos({token:buyer.token});
 if(rights.peixes?.tema!==true||rights.peixes?.trilha!==true||Object.keys(await service.direitos({token:admin.token})).length)throw Error('Direitos inconsistentes');
 onProgress('revisao_ficticia');
 if(await service.revisar({token:admin.token,orderId,motivo:'erro'})!=='revisado')throw Error('Revisão indisponível');
 if(Object.keys(await service.direitos({token:buyer.token})).length)throw Error('Revisão inconsistente');
 return 'diagnostico_aprovado';
}
async function main() {
 if(!process.stdin.isTTY||!process.stdout.isTTY){console.log('Use um terminal interativo.');return;}
 let muted=false;
 const output=new Writable({write(chunk,encoding,cb){if(!muted)process.stdout.write(chunk,encoding);cb();}});
 const rl=createInterface({input:process.stdin,output,terminal:true});
 async function hidden(label){process.stdout.write(label+' (oculto): ');muted=true;try{return await rl.question('');}finally{muted=false;process.stdout.write('\n');}}
 try {
  console.log('Teste isolado no projeto fanfic-283fd: usa duas contas fictícias novas.');
  console.log('Cria dados fictícios persistentes no Firestore de teste; não faz Pix nem exclui dados. Pode haver custos do Firebase.');
  console.log('Não use conta, projeto ou credencial de produção. Não compartilhe senhas ou tokens.');
  if((await rl.question('Para continuar digite TESTE: ')).trim()!=='TESTE'){console.log('Cancelado.');return;}
  const apiKey=(await hidden('Chave Web do projeto de teste')).trim();
  const comprador={email:(await hidden('E-mail do comprador fictício')).trim(),password:await hidden('Senha do comprador fictício')};
  const operador={email:(await hidden('E-mail do operador fictício')).trim(),password:await hidden('Senha do operador fictício')};
  const getAccessToken=async()=>execFileSync('gcloud',['auth','application-default','print-access-token'],{encoding:'utf8',stdio:['ignore','pipe','pipe']}).trim();
  const result=await executarDiagnostico({apiKey,comprador,operador,getAccessToken,fetcher:transporteTesteManual(),confirmado:true,onProgress:etapa=>console.log('Etapa: '+etapa)});
  console.log('Resultado: '+result);
 }catch{console.log('Resultado: diagnostico_nao_concluido. Nenhuma mensagem privada foi exibida; registros de teste podem ter sido criados.');}
 finally{rl.close();}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)await main();
