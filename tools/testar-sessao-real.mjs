/** Diagnóstico manual de uma conta fictícia no projeto de teste.
 * NÃO implanta Worker, não usa credencial administrativa e não faz pagamentos.
 */
import {createInterface} from 'node:readline/promises';
import {Writable} from 'node:stream';
import {pathToFileURL} from 'node:url';
import {verificarSessaoFirebase} from '../worker-pagamentos/firebase-sessao.mjs';

const projectId='fanfic-283fd';
const keysUrl='https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com';
const allowedActions=new Set(['/v1/accounts:signInWithPassword','/v1/accounts:lookup']);

// Rede restrita aos endpoints de autenticação conhecidos, sem redirecionamento.
export function transporteRestrito(baseFetch=fetch) {
 return async (input,options={})=>{
  const url=new URL(input);
  const auth=url.origin==='https://identitytoolkit.googleapis.com' && allowedActions.has(url.pathname) && url.searchParams.size===1 && url.searchParams.has('key') && options.method==='POST';
  const jwks=url.href===keysUrl && (!options.method || options.method==='GET');
  if(!auth && !jwks) throw new Error('Destino de rede não autorizado');
  return baseFetch(url.href,{...options,redirect:'error'});
 };
}

/** Somente retorna um resultado genérico, sem conta, token ou credenciais. */
export async function testarSessao({apiKey,email,password,fetcher=transporteRestrito()}) {
 if(typeof apiKey!=='string'||!/^[A-Za-z0-9_-]{1,128}$/.test(apiKey)||typeof email!=='string'||!email||typeof password!=='string'||!password) return 'dados_invalidos';
 let response;
 try {
  response=await fetcher(`https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=${apiKey}`,{
   method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({email,password,returnSecureToken:true}),redirect:'error'
  });
  if(!response.ok) return 'entrada_recusada';
  const data=await response.json();
  if(typeof data?.idToken!=='string' || !data.idToken) return 'entrada_indisponivel';
  try {
   await verificarSessaoFirebase({idToken:data.idToken,projectId,apiKey,fetcher});
   return 'verificacao_aprovada';
  } catch {
   // Não reproduzir mensagens do provedor, UID, claims ou token na saída.
   return 'verificacao_nao_concluida';
  }
 } catch { return 'entrada_indisponivel'; }
}

async function main() {
 if(!process.stdin.isTTY || !process.stdout.isTTY) {console.log('Use este teste em um terminal interativo.');return;}
 let muted=false;
 const output=new Writable({write(chunk,encoding,callback){if(!muted)process.stdout.write(chunk,encoding);callback();}});
 const rl=createInterface({input:process.stdin,output,terminal:true});
 try {
  console.log('Teste local do verificador experimental: projeto fanfic-283fd.');
  console.log('Use somente conta fictícia; os dados vão apenas aos endpoints do Firebase.');
  const apiKey=(await rl.question('Chave de API da Web: ')).trim();
  const email=(await rl.question('E-mail da conta fictícia: ')).trim();
  process.stdout.write('Senha da conta fictícia (não aparece ao digitar): ');
  muted=true;
  let password;
  try {password=await rl.question('');} finally {muted=false;process.stdout.write('\n');}
  const result=await testarSessao({apiKey,email,password});
  console.log('Resultado: '+result);
  console.log('Não envie dados de conta, chave, senha ou token.');
 } catch {console.log('\nTeste interrompido.');} finally {rl.close();}
}
if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href) await main();
