/** Modelo de apresentação isolado. Não está ligado ao app nem concede itens.
 * Não persiste direitos; o backend continua sendo a fonte de autoridade.
 */
const NAMES=Object.freeze({aries:'Áries',touro:'Touro',gemeos:'Gêmeos',cancer:'Câncer',leao:'Leão',virgem:'Virgem',libra:'Libra',escorpiao:'Escorpião',sagitario:'Sagitário',capricornio:'Capricórnio',aquario:'Aquário',peixes:'Peixes'});
function normalize(rights) {
 if(!rights || typeof rights!=='object' || Array.isArray(rights)) throw new Error('Direitos inválidos');
 const result=Object.create(null);
 for(const [id,item] of Object.entries(rights)) {
  if(!Object.hasOwn(NAMES,id) || !item || typeof item!=='object' || Array.isArray(item) || Object.keys(item).sort().join(',')!=='tema,trilha' || item.tema!==true || typeof item.trilha!=='boolean') throw new Error('Direitos inválidos');
  result[id]=Object.freeze({tema:true,trilha:item.trilha});
 }
 return Object.freeze(result);
}
const empty=()=>Object.freeze(Object.create(null));
export function criarModeloDireitosExperimental({consultar,onChange}) {
 if(typeof consultar!=='function' || typeof onChange!=='function') throw new Error('Configuração inválida');
 let user=null, generation=0, state=Object.freeze({status:'desconectado',direitos:empty()});
 function publish(status,direitos=empty()) {
  state=Object.freeze({status,direitos});
  onChange(state);
 }
 return Object.freeze({
  estado(){return state;},
  definirConta(next) {
   if(next!==null && (typeof next!=='object' || typeof next.uid!=='string' || !next.uid)) throw new Error('Conta inválida');
   user=next; generation++;
   publish(user?'nao_carregado':'desconectado');
  },
  async atualizar() {
   if(!user) {publish('desconectado');return;}
   const current=user, ticket=++generation;
   // Limpar antes da consulta evita apresentar direito desatualizado em falha.
   publish('carregando');
   try {
    const rights=normalize(await consultar(current));
    if(user!==current || ticket!==generation) return;
    publish('pronto',rights);
   } catch {
    if(user!==current || ticket!==generation) return;
    publish('erro');
   }
  }
 });
}
/** Apenas texto de apresentação; jamais usa conteúdo da prévia como propriedade. */
export function textoDireitosExperimental(state) {
 switch(state?.status) {
  case 'desconectado': return 'Entre na conta para consultar itens adquiridos.';
  case 'nao_carregado': return 'Itens adquiridos ainda não consultados.';
  case 'carregando': return 'Consultando itens adquiridos…';
  case 'erro': return 'Não foi possível consultar os itens. Tente novamente.';
  case 'pronto': {
   const rights=normalize(state.direitos);
   const items=Object.keys(NAMES).filter(id=>Object.hasOwn(rights,id)).map(id=>`${NAMES[id]}: ${rights[id].trilha?'tema e trilha':'tema'}`);
   return items.length?`Itens adquiridos: ${items.join(' · ')}.`:'Nenhum item adquirido nesta conta.';
  }
  default: throw new Error('Estado inválido');
 }
}
