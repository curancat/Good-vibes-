/** Diagnóstico manual de uma conta fictícia no projeto de teste.
 * NÃO implanta Worker, não usa credencial administrativa e não faz pagamentos.
 */
import {createInterface} from 'node:readline/promises';
import {Writable} from 'node:stream';
import {pathToFileURL} from 'node:url';
import {verificarSessaoFirebase} from '../worker-pagamentos/firebase-sessao.mjs';
import {SessaoInvalida} from '../worker-pagamentos/firebase-auth.mjs';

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

/** A sessão e os dados ficam em memória; a função exposta nunca retorna o token. */
export async function iniciarSessao({apiKey,email,password,fetcher=transporteRestrito()}) {
 if(typeof apiKey!=='string'||!/^[A-Za-z0-9_-]{1,128}$/.test(apiKey)||typeof email!=='string'||!email||typeof password!=='string'||!password) return {resultado:'dados_invalidos'};
 try {
  const response=await fetcher(`https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=${apiKey}`,{
   method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({email,password,returnSecureToken:true}),redirect:'error'
  });
  if(!response.ok) return {resultado:'entrada_recusada'};
  const data=await response.json();
  if(typeof data?.idToken!=='string' || !data.idToken) return {resultado:'entrada_indisponivel'};
  const idToken=data.idToken;
  const verificar=async()=>{
   try {
    await verificarSessaoFirebase({idToken,projectId,apiKey,fetcher});
    return 'verificacao_aprovada';
   } catch(error) {
    // Não reproduzir mensagens do provedor, UID, claims ou token na saída.
    return error instanceof SessaoInvalida?'sessao_invalida':'verificacao_nao_concluida';
   }
  };
  return {resultado:await verificar(),verificar};
 } catch {return {resultado:'entrada_indisponivel'};}
}
export async function testarSessao(options) {return (await iniciarSessao(options)).resultado;}

async function main() {
 if(!process.stdin.isTTY || !process.stdout.isTTY) {console.log('Use este teste em um terminal interativo.');return;}
 let muted=false;
 const output=new Writable({write(chunk,encoding,callback){if(!muted)process.stdout.write(chunk,encoding);callback();}});
 const rl=createInterface({input:process.stdin,output,terminal:true});
 try {
  console.log('Teste local do verificador experimental: projeto fanfic-283fd.');
  console.log('Use somente conta fictícia; os dados vão apenas aos endpoints do Firebase.');
  async function privateQuestion(label) {
   process.stdout.write(label+' (aparecem asteriscos): ');
   let shown=0;
   function indicate(char,key={}) {
    if(key.name==='backspace' && shown>0) {process.stdout.write('\b \b');shown--;return;}
    if(typeof char==='string' && char && !key.ctrl && !key.meta && !['return','enter','escape','tab'].includes(key.name)) {
     process.stdout.write('*');shown++;
    }
   }
   process.stdin.on('keypress',indicate);
   muted=true;
   try {return await rl.question('');} finally {
    process.stdin.off('keypress',indicate);muted=false;process.stdout.write('\n');
   }
  }
  const apiKey=(await privateQuestion('Chave de API da Web')).trim();
  const email=(await privateQuestion('E-mail da conta fictícia')).trim();
  const password=await privateQuestion('Senha da conta fictícia');
  const session=await iniciarSessao({apiKey,email,password});
  console.log('Resultado inicial: '+session.resultado);
  if(session.resultado==='verificacao_aprovada') {
   console.log('Para testar a mesma sessão, desative apenas esta conta fictícia no Firebase.');
   const proceed=(await rl.question('Depois pressione Enter para consultar novamente, ou digite n para encerrar: ')).trim().toLowerCase();
   if(proceed!=='n') console.log('Resultado da segunda consulta: '+await session.verificar());
   console.log('Reative a conta fictícia no Firebase se você a desativou.');
  }
  console.log('Não envie dados de conta, chave, senha ou token.');
 } catch {console.log('\nTeste interrompido.');} finally {rl.close();}
}
if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href) await main();
