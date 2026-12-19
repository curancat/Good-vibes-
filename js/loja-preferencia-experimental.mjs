/** Preferência local é conveniência, nunca prova de compra. NÃO integrado ao app.
 * Reaplicar apenas após consulta autenticada de direitos na conta atual.
 */
const KEY='gv_zodiac_preference_v1';
const SIGNS=new Set(['aries','touro','gemeos','cancer','leao','virgem','libra','escorpiao','sagitario','capricornio','aquario','peixes']);
export function criarPreferenciaExperimental({storage,aplicacao,getCurrentUser}) {
 if(!storage||typeof storage.getItem!=='function'||typeof storage.setItem!=='function'||typeof storage.removeItem!=='function'||!aplicacao||typeof aplicacao.selecionar!=='function'||typeof aplicacao.estado!=='function'||typeof aplicacao.contaAtual!=='function'||typeof aplicacao.desativar!=='function'||typeof getCurrentUser!=='function')throw Error('Configuração inválida');
 const user=()=>{const u=getCurrentUser();return u&&typeof u.uid==='string'&&/^[A-Za-z0-9_-]{1,128}$/.test(u.uid)?u:null;};
 return Object.freeze({
  selecionar(signo,{trilha=false}={}) {
   const current=user();if(!current||aplicacao.contaAtual()!==current)throw Error('Entre na conta');
   aplicacao.selecionar(signo,{trilha});
   if(user()!==current) {aplicacao.desativar();throw Error('Sessão alterada');}
   try {storage.setItem(KEY,JSON.stringify({uid:current.uid,signo,trilha}));} catch {/* preferência não salva; não afeta direitos */}
  },
  restaurar() {
   const current=user();if(!current||aplicacao.contaAtual()!==current||aplicacao.estado().status!=='pronto')return false;
   let saved;try {saved=JSON.parse(storage.getItem(KEY));}catch{return false;}
   if(!saved||typeof saved!=='object'||Array.isArray(saved)||Object.keys(saved).sort().join(',')!=='signo,trilha,uid'||saved.uid!==current.uid||!SIGNS.has(saved.signo)||typeof saved.trilha!=='boolean')return false;
   try {aplicacao.selecionar(saved.signo,{trilha:saved.trilha});}catch{return false;}
   if(user()!==current){aplicacao.desativar();return false;}
   return true;
  },
  esquecer() {try {storage.removeItem(KEY);}catch{/* armazenamento indisponível */} aplicacao.desativar();}
 });
}
