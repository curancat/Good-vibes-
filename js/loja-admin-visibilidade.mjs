/** Exibição apenas; isto NÃO é autorização de operações ou proteção de dados.
 * A flag deve vir do token Firebase e ser atribuída somente por backend confiável.
 * A conta autorizada não é armazenada no repositório público.
 */
export function criarControleVisibilidadeAdmin({usuarioAtual,onChange}) {
 if(typeof usuarioAtual!=='function'||typeof onChange!=='function')throw Error('Configuração inválida');
 let generation=0;
 return Object.freeze({
  async atualizar(usuario) {
   const ticket=++generation;
   // Falha fechada também durante atualização e troca de conta.
   onChange(false);
   if(!usuario||usuarioAtual()!==usuario||typeof usuario.getIdTokenResult!=='function')return;
   try {
    const token=await usuario.getIdTokenResult();
    if(ticket!==generation||usuarioAtual()!==usuario)return;
    onChange(token?.claims?.gv_store_operator===true);
   } catch { /* Sem sessão válida, sem ícone. */ }
  }
 });
}
