/** Verificação EXPERIMENTAL da sessão Firebase; não ligada ao Worker publicado.
 * A API key identifica o projeto; não é um token de serviço. O ID token deve
 * ser enviado apenas no corpo HTTPS, nunca em URL, logs, navegador de terceiros
 * ou repositório. A chamada remota e os campos ainda exigem validação real.
 */
import {verifyFirebaseIdToken, SessaoInvalida} from './firebase-auth.mjs';

export async function verificarSessaoFirebase({idToken,projectId,apiKey,fetcher=fetch,now}) {
 if(typeof apiKey!=='string' || !/^[A-Za-z0-9_-]{1,128}$/.test(apiKey) || typeof fetcher!=='function') throw new Error('Configuração inválida');
 // Só consulta a conta depois de conferir assinatura, projeto e validade.
 const identity=await verifyFirebaseIdToken(idToken,projectId,{fetcher,...(now===undefined?{}:{now})});
 const response=await fetcher(`https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${apiKey}`,{
  method:'POST',headers:{'content-type':'application/json',accept:'application/json'},
  body:JSON.stringify({idToken}),redirect:'error'
 });
 if(!response.ok) {
  // Em testes reais, o lookup retornou 400 + USER_DISABLED ou TOKEN_EXPIRED
  // após desativação ou revogação. Outros erros continuam indisponíveis.
  if(response.status===400) {
   let errorBody;
   try {errorBody=await response.json();} catch {throw new Error('Verificação de sessão indisponível');}
   if(['USER_DISABLED','TOKEN_EXPIRED'].includes(errorBody?.error?.message)) throw new SessaoInvalida();
  }
  throw new Error('Verificação de sessão indisponível');
 }
 const body=await response.json();
 if(!Array.isArray(body?.users) || body.users.length!==1) throw new Error('Sessão inválida');
 const account=body.users[0];
 // Ausência dos campos críticos bloqueia, sem supor uma conta ativa.
 if(!account || account.localId!==identity.uid || typeof account.disabled!=='boolean') throw new Error('Resposta de conta inválida');
 if(account.disabled) throw new SessaoInvalida();
 if(typeof account.validSince!=='string' || !/^\d{1,15}$/.test(account.validSince)) throw new Error('Resposta de conta inválida');
 const validSince=Number(account.validSince);
 if(!Number.isSafeInteger(validSince)) throw new Error('Resposta de conta inválida');
 if(identity.authTime<validSince) throw new SessaoInvalida();
 return identity;
}
