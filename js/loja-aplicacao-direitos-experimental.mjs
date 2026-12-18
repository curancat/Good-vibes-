/** Controle de apresentação para laboratório; não autentica, não persiste e
 * não integra a prévia. A fonte dos direitos deve ser consultada no backend.
 * Não usar como mecanismo de segurança para conteúdo privado ou reprodução.
 */
import {criarModeloDireitosExperimental} from './loja-direitos-experimental.mjs';

export function criarAplicacaoDireitosExperimental({consultar,aplicar,limpar,onChange}) {
 if(typeof aplicar!=='function'||typeof limpar!=='function'||typeof onChange!=='function') throw Error('Configuração inválida');
 let ativo=null,contaAtual=null;
 const model=criarModeloDireitosExperimental({consultar,onChange:state=>{
  // Na troca de conta, atualização, erro e saída, retirar qualquer apresentação
  // até haver novo resultado válido, inclusive interromper áudio em limpar().
  if(state.status!=='pronto' || (ativo && (!state.direitos[ativo.signo]?.tema || (ativo.trilha && !state.direitos[ativo.signo].trilha)))) {
   if(ativo) {ativo=null;limpar();}
  }
  onChange(state);
 }});
 return Object.freeze({
  estado:()=>model.estado(),
  definirConta(conta) {model.definirConta(conta);contaAtual=conta;},
  contaAtual:()=>contaAtual,
  atualizar:()=>model.atualizar(),
  selecionar(signo,{trilha=false}={}) {
   const state=model.estado();
   if(typeof signo!=='string'||typeof trilha!=='boolean'||state.status!=='pronto'||state.direitos[signo]?.tema!==true||(trilha&&state.direitos[signo].trilha!==true)) throw Error('Item não concedido');
   // Limpar primeiro impede manter áudio/tema anterior se aplicação falhar.
   if(ativo) {ativo=null;limpar();}
   try {aplicar({signo,trilha});ativo={signo,trilha};}
   catch(error) {limpar();throw error;}
  },
  desativar() {if(ativo){ativo=null;limpar();}}
 });
}
