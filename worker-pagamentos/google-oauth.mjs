/** Autorização experimental de conta de serviço para Firestore.
 * NÃO está conectada ao Worker publicado. Chaves apenas via secret do backend;
 * jamais usar no navegador, no repositório ou antes de revisar IAM e custos.
 * https://developers.google.com/identity/protocols/oauth2/service-account
 */
const TOKEN_URL='https://oauth2.googleapis.com/token';
const SCOPE='https://www.googleapis.com/auth/datastore';
const encoder=new TextEncoder();
function b64url(bytes) {
  let raw='';
  for (const byte of bytes) raw+=String.fromCharCode(byte);
  return btoa(raw).replace(/=/g,'').replace(/\+/g,'-').replace(/\//g,'_');
}
const encodeJSON=value=>b64url(encoder.encode(JSON.stringify(value)));
function pemBytes(pem) {
  if (typeof pem!=='string' || pem.length>16384 || !/^-----BEGIN PRIVATE KEY-----\r?\n[A-Za-z0-9+/=\r\n]+\r?\n-----END PRIVATE KEY-----\s*$/.test(pem)) throw new Error('Chave inválida');
  const encoded=pem.replace('-----BEGIN PRIVATE KEY-----','').replace('-----END PRIVATE KEY-----','').replace(/\s/g,'');
  try {return Uint8Array.from(atob(encoded),c=>c.charCodeAt(0));} catch {throw new Error('Chave inválida');}
}
/** Retorna função com cache em memória. O fetcher e relógio são injetáveis para testes. */
export function criarTokenServico({clientEmail,privateKey,fetcher=fetch,now=()=>Math.floor(Date.now()/1000)}) {
  if(typeof clientEmail!=='string' || clientEmail.length>254 || !/^[a-z0-9][a-z0-9-]*@[a-z0-9][a-z0-9-]*\.iam\.gserviceaccount\.com$/.test(clientEmail) || typeof fetcher!=='function' || typeof now!=='function') throw new Error('Configuração inválida');
  const keyBytes=pemBytes(privateKey);
  let cached=null, validUntil=0, pending=null, keyPromise;
  async function obtain() {
    const issued=now();
    if(!Number.isSafeInteger(issued) || issued<=0) throw new Error('Relógio inválido');
    const header=encodeJSON({alg:'RS256',typ:'JWT'});
    const claims=encodeJSON({iss:clientEmail,scope:SCOPE,aud:TOKEN_URL,iat:issued,exp:issued+3600});
    const message=`${header}.${claims}`;
    keyPromise ||= crypto.subtle.importKey('pkcs8',keyBytes,{name:'RSASSA-PKCS1-v1_5',hash:'SHA-256'},false,['sign']);
    const sig=await crypto.subtle.sign('RSASSA-PKCS1-v1_5',await keyPromise,encoder.encode(message));
    const response=await fetcher(TOKEN_URL,{method:'POST',headers:{'content-type':'application/x-www-form-urlencoded',accept:'application/json'},body:new URLSearchParams({grant_type:'urn:ietf:params:oauth:grant-type:jwt-bearer',assertion:`${message}.${b64url(new Uint8Array(sig))}`}).toString(),redirect:'error'});
    if(!response.ok) throw new Error('Autorização indisponível');
    const data=await response.json();
    if(typeof data?.access_token!=='string' || !data.access_token || data.access_token.length>16384 || /[\s\r\n]/.test(data.access_token) || (typeof data.token_type!=='string' || data.token_type.toLowerCase()!=='bearer') || !Number.isSafeInteger(data.expires_in) || data.expires_in<61 || data.expires_in>3600) throw new Error('Resposta de autorização inválida');
    // Calculado a partir do início da solicitação: rede lenta não estende validade.
    const deadline=issued+data.expires_in-60;
    if(now()>=deadline) throw new Error('Autorização expirada');
    cached=data.access_token; validUntil=deadline;
    return cached;
  }
  return async function getAccessToken() {
    if(cached && now()<validUntil) return cached;
    if(!pending) pending=obtain().finally(()=>{pending=null;});
    return pending;
  };
}
