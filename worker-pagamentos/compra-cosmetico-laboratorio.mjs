/** Laboratório de migração da compra com gold. NÃO é rota nem altera dados.
 * `estado`, catálogo, desconto e congelamento DEVEM vir de fontes confiáveis do
 * servidor. No app atual eles podem ser alterados pelo cliente: não usar em
 * produção. A futura gravação deve ser atômica, idempotente e auditável.
 */
const ID=/^[\p{L}\p{N}_-]{1,160}$/u;
export function criarPlanejadorCosmeticoLaboratorio({cosmeticos,molduras,limiteDesconto}) {
 if(!Array.isArray(cosmeticos)||!Array.isArray(molduras)||typeof limiteDesconto!=='number'||!Number.isFinite(limiteDesconto)||limiteDesconto<0||limiteDesconto>0.5)throw Error('Configuração inválida');
 const catalog=new Map();
 for(const [type,items] of [['cosmetico',cosmeticos],['moldura',molduras]])for(const item of items){
  if(!item||typeof item.id!=='string'||!ID.test(item.id)||typeof item.name!=='string'||!item.name||item.name.length>160||!Number.isSafeInteger(item.price)||item.price<1||catalog.has(item.id))throw Error('Catálogo inválido');
  catalog.set(item.id,Object.freeze({id:item.id,name:item.name,price:item.price,type}));
 }
 return function planejar({estado,id,agora,congelado}) {
  if(!estado||typeof estado!=='object'||typeof id!=='string'||!ID.test(id)||!Number.isSafeInteger(agora)||agora<0||typeof congelado!=='boolean')throw Error('Dados inválidos');
  if(congelado)throw Error('Conta congelada');
  const item=catalog.get(id);
  if(!item||!Number.isSafeInteger(estado.gold)||estado.gold<0||!Array.isArray(estado.cosmetics)||estado.cosmetics.some(x=>typeof x!=='string'))throw Error('Dados inválidos');
  if(estado.cosmetics.includes(id))throw Error('Item já adquirido');
  let discount=0;
  if(item.type==='cosmetico') {
   if(estado.buffs!==undefined&&!Array.isArray(estado.buffs))throw Error('Efeitos inválidos');
   for(const buff of estado.buffs||[]) {
    if(!buff||typeof buff!=='object')throw Error('Efeitos inválidos');
    if(buff.effectId!=='shop_discount')continue;
    if(typeof buff.value!=='number'||!Number.isFinite(buff.value)||buff.value<0||!Number.isSafeInteger(buff.expiresAt))throw Error('Efeitos inválidos');
    if(buff.expiresAt>agora)discount+=buff.value;
   }
   discount=Math.min(limiteDesconto,discount);
  }
  // A fórmula para cosméticos e molduras acompanha a UI atual.
  const price=item.type==='cosmetico'?Math.max(1,Math.floor(item.price*(1-Math.min(0.5,discount)))):item.price;
  if(estado.gold<price)throw Error('Gold insuficiente');
  return Object.freeze({gold:estado.gold-price,cosmetics:Object.freeze([...estado.cosmetics,id]),ledger:Object.freeze({type:'compra',label:`${item.type==='cosmetico'?'Cosmético':'Moldura de carta'}: ${item.name}`.slice(0,120),delta:-price})});
 };
}
