/** Laboratório demo isolado. Catálogo, contas e identidade são fictícios.
 * Não usar com itens reais ou especiais nem publicar como rota.
 */
const PROJECT=/^demo-[a-z0-9][a-z0-9-]{0,22}[a-z0-9]$/;
const UID=/^[A-Za-z0-9_-]{1,128}$/;
const ID=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const MAT=/^[\p{L}\p{N}_-]{1,100}$/u;
const BAD_KEYS=new Set(['__proto__','prototype','constructor']);
const SPECIAL=new Set(['arma_relogio_de_bolso','arma_presilha']);
export function criarPresenteMaterialLaboratorio({projectId,db,doc,runTransaction,autorizar,materiais}){
 if(typeof projectId!=='string'||!PROJECT.test(projectId)||db?.app?.options?.projectId!==projectId||typeof doc!=='function'||typeof runTransaction!=='function'||typeof autorizar!=='function'||!Array.isArray(materiais)||materiais.length===0||materiais.some(m=>typeof m!=='string'||!MAT.test(m)||(BAD_KEYS.has(m)||SPECIAL.has(m))))throw Error('Configuração inválida');
 const allowed=new Set(materiais),conta=uid=>doc(db,'laboratorio_presente_material_contas',uid),gift=id=>doc(db,'laboratorio_presentes_materiais',id);
 function validInventory(inv){return inv!==null&&typeof inv==='object'&&!Array.isArray(inv)&&Object.entries(inv).every(([k,v])=>MAT.test(k)&&!BAD_KEYS.has(k)&&Number.isSafeInteger(v)&&v>=0);}
 async function enviar({token,origem,destino,materialId,quantidade,id}){
  if(typeof origem!=='string'||!UID.test(origem)||typeof destino!=='string'||!UID.test(destino)||origem===destino||!allowed.has(materialId)||!Number.isSafeInteger(quantidade)||quantidade<1||typeof id!=='string'||!ID.test(id))throw Error('Solicitação inválida');
  if((await autorizar(token))?.uid!==origem)throw Error('Não autorizado');
  return runTransaction(db,async tx=>{
   const ref=gift(id),old=await tx.get(ref);
   if(old.exists()){const p=old.data();if(p.id!==id||p.origem!==origem||p.destino!==destino||p.materialId!==materialId||p.quantidade!==quantidade||!['pendente','resgatado'].includes(p.status))throw Error('Operação inconsistente');return {id,origem,destino,materialId,quantidade};}
   const from=conta(origem),to=conta(destino),a=await tx.get(from),b=await tx.get(to);
   if(!a.exists()||!b.exists()||a.data().congelado!==false||b.data().congelado!==false)throw Error('Conta indisponível');
   const inv=a.data().inv;if(!validInventory(inv)||!Number.isSafeInteger(inv[materialId])||inv[materialId]<quantidade)throw Error('Inventário inválido ou insuficiente');
   const next={...inv};next[materialId]-=quantidade;if(next[materialId]===0)delete next[materialId];
   tx.update(from,{inv:next});tx.set(ref,{id,origem,destino,materialId,quantidade,status:'pendente'});return {id,origem,destino,materialId,quantidade};
  });
 }
 async function resgatar({token,uid,id}){
  if(typeof uid!=='string'||!UID.test(uid)||typeof id!=='string'||!ID.test(id))throw Error('Solicitação inválida');
  if((await autorizar(token))?.uid!==uid)throw Error('Não autorizado');
  return runTransaction(db,async tx=>{
   const ref=gift(id),snapshot=await tx.get(ref);if(!snapshot.exists())throw Error('Presente indisponível');const p=snapshot.data();
   if(p.id!==id||p.destino!==uid||typeof p.origem!=='string'||!UID.test(p.origem)||p.origem===uid||!allowed.has(p.materialId)||!Number.isSafeInteger(p.quantidade)||p.quantidade<1)throw Error('Presente inválido');
   if(p.status==='resgatado')return {id,materialId:p.materialId,quantidade:p.quantidade};if(p.status!=='pendente')throw Error('Presente indisponível');
   const to=conta(uid),snap=await tx.get(to);if(!snap.exists()||snap.data().congelado!==false)throw Error('Conta indisponível');
   const inv=snap.data().inv;if(!validInventory(inv)||!Number.isSafeInteger((inv[p.materialId]??0)+p.quantidade))throw Error('Inventário inválido');
   tx.update(to,{inv:{...inv,[p.materialId]:(inv[p.materialId]??0)+p.quantidade}});tx.update(ref,{status:'resgatado'});return {id,materialId:p.materialId,quantidade:p.quantidade};
  });
 }
 return {enviar,resgatar};
}
