/** Cálculo isolado, com efeitos fornecidos por fonte fictícia do servidor.
 * Não valida como os efeitos foram obtidos e não é apropriado para produção.
 */
export function calcularBonusPresenteLaboratorio({quantidade,tipo,buffs,agora}){
 if(!Number.isSafeInteger(quantidade)||quantidade<1||!['normal','job','market'].includes(tipo)||!Array.isArray(buffs)||!Number.isSafeInteger(agora)||agora<0)throw Error('Dados inválidos');
 const caps={gift_gold:0.5,market_luck:0.5},sum={gift_gold:0,market_luck:0};
 for(const buff of buffs){
  if(!buff||typeof buff!=='object')throw Error('Efeito inválido');
  if(!Object.hasOwn(sum,buff.effectId))continue;
  if(typeof buff.value!=='number'||!Number.isFinite(buff.value)||buff.value<0||!Number.isSafeInteger(buff.expiresAt)||buff.expiresAt<0)throw Error('Efeito inválido');
  if(buff.expiresAt>agora)sum[buff.effectId]+=buff.value;
 }
 const gift=Math.min(1.5,Math.min(caps.gift_gold,sum.gift_gold));
 const market=tipo==='market'?Math.min(caps.market_luck,sum.market_luck):0;
 const bonus=Math.floor(quantidade*(gift+market));
 if(!Number.isSafeInteger(bonus)||!Number.isSafeInteger(quantidade+bonus))throw Error('Valor excedido');
 return {bonus,total:quantidade+bonus};
}
