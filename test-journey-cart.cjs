const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const source=fs.readFileSync(__dirname+'/app.js','utf8');
const handlers={};
const events=[];
const badge={textContent:'0'};
const toast={textContent:'',classList:{add(){},remove(){}}};
const app={innerHTML:''};
const document={
  querySelector(selector){if(selector==='#app')return app;if(selector==='.cart-count')return badge;if(selector==='.search-input')return {addEventListener(){}};if(selector==='.toast')return toast;return null},
  querySelectorAll(){return []},
  addEventListener(type,fn){handlers[type]=fn}
};
const memory=new Map();
const localStorage={getItem:k=>memory.get(k)||null,setItem:(k,v)=>memory.set(k,String(v)),removeItem:k=>memory.delete(k)};
class MockEvent{constructor(type,init={}){this.type=type;this.detail=init.detail}}
const window={addEventListener(){},dispatchEvent:e=>events.push(e),scrollTo(){}};
const context={window,document,location:{hash:'#home'},localStorage,CustomEvent:MockEvent,URLSearchParams,Number,Math,Array,Date,console,setTimeout:()=>1,clearTimeout(){}};
vm.runInNewContext(source,context,{filename:'app.js'});
const api=window.BWCartApi;
assert.ok(api,'cart API is initialized');

const unrelated=api.add('benzoyl-bodywash','',1);
assert.equal(unrelated.isNew,true);
api.add('magnesium-lotion','200',2);
api.add('magnesium-lotion','300',4);
assert.equal(api.get('magnesium-lotion','200').qty,2);
assert.equal(api.get('magnesium-lotion','300').qty,4);
assert.equal(api.replace('magnesium-lotion','200','magnesium-lotion','300',2),true);
assert.equal(api.get('magnesium-lotion','200'),null);
assert.equal(api.get('magnesium-lotion','300').qty,6);
assert.equal(api.get('benzoyl-bodywash','').qty,1,'unrelated cart rows remain unchanged');
assert.equal(Number(badge.textContent),7,'cart count reflects merged quantity and unrelated row');
assert.ok(JSON.parse(localStorage.getItem('bw-cart-v2')).every(row=>Object.keys(row).sort().join(',')==='id,qty,variant'),'cart persistence contains only catalogue ID, variant and quantity');

const before=events.filter(e=>e.type==='bw:cartadd').length;
const button={disabled:false,isConnected:true,dataset:{add:'calcium-gummies',variant:''},hasAttribute:()=>false};
const event={target:{closest:s=>s==='[data-add]'?button:null}};
handlers.click(event);
const afterFirst=events.filter(e=>e.type==='bw:cartadd');
assert.equal(afterFirst.length,before+1,'new line item emits a suitability prompt event');
assert.equal(afterFirst.at(-1).detail.productId,'calcium-gummies');
assert.equal(afterFirst.at(-1).detail.lineItemId,'calcium-gummies::');
assert.deepEqual(Object.keys(afterFirst.at(-1).detail).sort(),['lineItemId','productId','quantity','variant']);
button.disabled=false;
handlers.click(event);
assert.equal(events.filter(e=>e.type==='bw:cartadd').length,before+1,'adding to an existing line does not re-prompt');
assert.equal(api.get('calcium-gummies','').qty,2);

const countBeforeQuizAdd=events.filter(e=>e.type==='bw:cartadd').length;
api.add('multivitamin-gummies','',1);
assert.equal(events.filter(e=>e.type==='bw:cartadd').length,countBeforeQuizAdd,'direct quiz cart API additions do not re-trigger the prompt');
process.stdout.write('PASS cart lines preserve variant and quantity; replacement merges duplicates and keeps unrelated items\n');
process.stdout.write('PASS only a newly created direct-add line prompts; repeats and quiz API adds do not re-prompt\n');
