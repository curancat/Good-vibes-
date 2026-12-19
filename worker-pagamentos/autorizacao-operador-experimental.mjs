/** Somente composição em servidor: não recebe UID permitido do cliente.
 * `verificarSessao` deve validar assinatura, projeto, validade e revogação.
 * Nenhuma conta real é configurada por este módulo de laboratório.
 */
const UID=/^[A-Za-z0-9_-]{1,128}$/;
export function criarAutorizadorOperadorExperimental({uidAutorizado,verificarSessao,now=()=>Math.floor(Date.now()/1000),maxAuthAgeSeconds=300}) {
 if(typeof uidAutorizado!=='string'||!UID.test(uidAutorizado)||typeof verificarSessao!=='function'||typeof now!=='function'||!Number.isSafeInteger(maxAuthAgeSeconds)||maxAuthAgeSeconds<1||maxAuthAgeSeconds>300) throw Error('Configuração inválida');
 return async function autorizar(token) {
  if(typeof token!=='string'||!token||token.length>16384) throw Error('Não autorizado');
  const identity=await verificarSessao(token);
  const timestamp=now();
  if(typeof identity?.uid!=='string'||identity.uid!==uidAutorizado||!Number.isSafeInteger(timestamp)||!Number.isSafeInteger(identity.authTime)||identity.authTime>timestamp+60||timestamp-identity.authTime>maxAuthAgeSeconds) throw Error('Não autorizado');
  return {uid:uidAutorizado};
 };
}
