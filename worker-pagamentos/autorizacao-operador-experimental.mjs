/** Somente composição em servidor: não recebe UID permitido do cliente.
 * `verificarSessao` deve validar assinatura, projeto, validade e revogação.
 * Nenhuma conta real é configurada por este módulo de laboratório.
 */
const UID=/^[A-Za-z0-9_-]{1,128}$/;
export function criarAutorizadorOperadorExperimental({uidAutorizado,verificarSessao}) {
 if(typeof uidAutorizado!=='string'||!UID.test(uidAutorizado)||typeof verificarSessao!=='function') throw Error('Configuração inválida');
 return async function autorizar(token) {
  if(typeof token!=='string'||!token||token.length>16384) throw Error('Não autorizado');
  const identity=await verificarSessao(token);
  if(typeof identity?.uid!=='string'||identity.uid!==uidAutorizado) throw Error('Não autorizado');
  return {uid:uidAutorizado};
 };
}
