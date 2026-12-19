import {test} from 'node:test';
import assert from 'node:assert/strict';
import {planejarDireitos} from '../worker-pagamentos/direitos.mjs';
const order={uid:'a',orderId:'pedido-1',status:'reservado',produto:'tema',signos:['aries'],valorCentavos:300,moeda:'BRL'};
const ok={resultado:'confirmado',uid:'a',orderId:'pedido-1'};
test('tema individual não inclui música; pacote inclui cada tema e trilha',()=>{
 assert.deepEqual(planejarDireitos(order,ok),[{uid:'a',orderId:'pedido-1',signo:'aries',tema:true,trilha:false}]);
 const pack={...order,produto:'pacote',signos:['aries','touro','peixes'],valorCentavos:1000};
 assert.equal(planejarDireitos(pack,ok).length,3);
 assert.ok(planejarDireitos(pack,ok).every(right=>right.tema && right.trilha));
});
test('não planeja acesso para pagamento pendente, outra conta ou valor divergente',()=>{
 for(const bad of [{...ok,resultado:'pendente'},{...ok,uid:'b'},{...ok,orderId:'outro'}]) assert.throws(()=>planejarDireitos(order,bad));
 assert.throws(()=>planejarDireitos({...order,valorCentavos:1},ok));
 assert.throws(()=>planejarDireitos({...order,status:'reembolsado'},ok));
 assert.equal(planejarDireitos({...order,status:'confirmado'},ok).length,1);
});
