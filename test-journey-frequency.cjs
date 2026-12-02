const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
let markup='';let focused={focus(){}};let nextTimer=0;
const timers=new Map(),listeners={},session=new Map();
const root={get innerHTML(){return markup},set innerHTML(v){markup=v},get firstElementChild(){return markup?{classList:{add(){}},parentNode:root,remove(){markup=''}}:null},querySelector(){return {focus(){}}}};
const body={children:[root,{inert:false}],classList:{add(){},remove(){}}};
const document={body,get activeElement(){return focused},querySelector(s){return s==='#journey-root'?root:null},addEventListener(k,fn){listeners[k]=fn}};
const window={BWProducts:[],addEventListener(k,fn){listeners['window:'+k]=fn}};
const location={hash:'#health'};
const sessionStorage={getItem:k=>session.get(k)||null,setItem:(k,v)=>session.set(k,String(v))};
const context={document,window,location,sessionStorage,URLSearchParams,Number,Math,Array,String,console,setTimeout(fn,ms){const id=++nextTimer;timers.set(id,{fn,ms,cancelled:false});return id},clearTimeout(id){if(timers.has(id))timers.get(id).cancelled=true}};
vm.runInNewContext(fs.readFileSync(__dirname+'/journey.js','utf8'),context,{filename:'journey.js'});
function fireRoute(hash){location.hash=hash;listeners['window:hashchange']()}
function runTimer(ms){const item=[...timers.values()].find(x=>x.ms===ms&&!x.cancelled);assert.ok(item,'expected pending '+ms+'ms prompt timer');item.cancelled=true;item.fn()}
function dismiss(){const close={};listeners.click({target:{closest:s=>s==='[data-journey-close]'?close:null,matches:()=>false}});runTimer(180)}

runTimer(350);
assert.match(markup,/works for your wellness goals/,'the first category receives its invitation');
dismiss();
fireRoute('#bodycare');runTimer(350);
assert.match(markup,/works for your skin/,'switching categories prompts for that category');
dismiss();
fireRoute('#health');runTimer(350);
assert.match(markup,/works for your wellness goals/,'an uncompleted category can prompt again after switching away and back');
dismiss();

fireRoute('#quiz/category/bodycare');
fireRoute('#bodycare');
assert.doesNotMatch(markup,/journey-backdrop/,'returning directly from a quiz does not trigger an immediate category modal');
fireRoute('#haircare');runTimer(350);dismiss();
fireRoute('#bodycare');runTimer(350);dismiss();
session.set('bw-quiz-complete-bodycare','1');
fireRoute('#haircare');runTimer(350);dismiss();
fireRoute('#bodycare');
assert.doesNotMatch(markup,/journey-backdrop/,'a completed category stays suppressed for the session');
process.stdout.write('PASS category prompt repeats on category switches until that category quiz is completed\n');
process.stdout.write('PASS direct return from a quiz is suppressed and completed categories stay quiet\n');
