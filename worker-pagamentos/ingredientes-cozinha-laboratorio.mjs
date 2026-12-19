/** Planejador isolado, sem gravação; NUNCA usar como autorização de preparo.
 * Inventário, catálogo, efeito e sorteio precisam de origem confiável no servidor.
 * Não implementa minijogo, forno, falhas, preparo instantâneo nem recebimento.
 */
const NAME=/^[\p{L}\p{N}_-]{1,100}$/u;
const BAD=new Set(['__proto__','constructor','prototype']);
export function planejarIngredientesCozinhaLaboratorio({dish,food,bonusQualidade,sorteio}){
 if(!dish||!Array.isArray(dish.ingredients)||!dish.ingredients.length||!food||typeof food!=='object'||Array.isArray(food)||typeof bonusQualidade!=='number'||!Number.isFinite(bonusQualidade)||bonusQualidade<0||bonusQualidade>1||typeof sorteio!=='number'||!Number.isFinite(sorteio)||sorteio<0||sorteio>=1)throw Error('Dados inválidos');
 const ingredients=new Set();let total=0,weighted=0;const next={...food};
 for(const ing of dish.ingredients){
  if(typeof ing?.id!=='string'||!NAME.test(ing.id)||BAD.has(ing.id)||ingredients.has(ing.id)||!Number.isSafeInteger(ing.qty)||ing.qty<1||ing.qty>10000)throw Error('Receita inválida');ingredients.add(ing.id);
  let need=ing.qty;
  for(const q of [1,2,3]){
   const k=`${ing.id}@${q}`,have=Object.hasOwn(next,k)?next[k]:0;
   if(!Number.isSafeInteger(have)||have<0)throw Error('Ingrediente inválido');
   const take=Math.min(have,need);if(take){next[k]=have-take;if(next[k]===0)delete next[k];need-=take;weighted+=q*take;total+=take;}
  }
  if(need)throw Error('Ingredientes insuficientes');
 }
 let qualidade=Math.max(1,Math.min(3,Math.round(weighted/total)));if(sorteio<bonusQualidade)qualidade=Math.min(3,qualidade+1);
 return {food:next,qualidade};
}
