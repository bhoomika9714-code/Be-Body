const assert = require('node:assert/strict');
const E = require('./quiz-engine.js');
const catalog = [
  ['magnesium-gummies','health'],['calcium-gummies','health'],['multivitamin-gummies','health'],['glutathione-gummies','health'],
  ['aha-bodywash','bodycare'],['salicylic-ceramide-bodywash','bodycare'],['salicylic-bodywash','bodycare'],['benzoyl-bodywash','bodycare'],
  ['urea-lotion','bodycare'],['urea-20-lotion','bodycare'],['niacinamide-lotion','bodycare'],['magnesium-lotion','bodycare'],
  ['hair-growth-25','haircare'],['hair-growth-50','haircare'],['strength-serum-100','haircare'],['strength-serum-50','haircare'],['frizz-serum','haircare']
].map(([id,category])=>({id,category,group:category==='bodycare'?(id.includes('bodywash')?'washes':'lotions'):undefined,name:id,size:'standard',price:100,mrp:100,image:'official.jpg',slug:id,variants:id==='magnesium-lotion'?[{id:'200',label:'200 ml',price:100,image:'official.jpg'},{id:'300',label:'300 ml',price:150,image:'official.jpg'}]:undefined}));
const result=(category,answers,extra={})=>E.evaluate({mode:'category',category,answers,...extra},catalog);
const pass=(name,fn)=>{fn();process.stdout.write('PASS '+name+'\n')};

pass('gummy quiz removes kidney stones question and retains general kidney-condition screening',()=>{
  const questions=E.buildQuestions({mode:'category',category:'health',answers:{goals:['bones']}},catalog);
  assert.ok(!questions.some(q=>q.key==='kidney_stones'));
  assert.ok(questions.some(q=>q.key==='wellness_safety'&&q.kind==='multi'));assert.ok(!questions.some(q=>q.key==='pregnancy'||q.key==='medical'||q.key==='kidney_stones'));assert.deepEqual(questions.find(q=>q.key==='wellness_safety').exclusive,['none','prefer']);
  assert.equal(result('health',{goals:['bones'],age:'adult',wellness_safety:['medication'],supplements:'no',allergy:'no'}).type,'safety');
});

pass('health goals map to existing gummy listings',()=>{
  for(const [goal,id] of [['bones','calcium-gummies'],['sleep','magnesium-gummies'],['energy','multivitamin-gummies'],['glow','glutathione-gummies']]){
    const r=result('health',{goals:[goal],age:'adult',wellness_safety:['none'],supplements:'no',allergy:'no',routine:'fine'});
    assert.equal(r.type,'good');assert.equal(r.candidates[0].id,id);
  }
});
pass('supplement safety flags override matches',()=>{
  for(const answers of [
    {age:'under18',wellness_safety:['none'],supplements:'no',allergy:'no'},
    {age:'adult',wellness_safety:['pregnancy'],supplements:'no',allergy:'no'},
    {age:'adult',wellness_safety:['condition'],supplements:'no',allergy:'no'},
    {age:'adult',wellness_safety:['medication'],supplements:'no',allergy:'no'},
    {age:'adult',wellness_safety:['none'],supplements:'no',allergy:'yes'}
  ]) assert.equal(result('health',{goals:['bones'],...answers}).type,'safety');
  assert.equal(result('health',{goals:['sleep'],age:'adult',wellness_safety:['prefer'],supplements:'no',allergy:'no'}).type,'safety');
});
pass('known supplement overlap avoids the overlapping product',()=>{
  const r=result('health',{goals:['sleep'],age:'adult',wellness_safety:['none'],supplements:'yes',supplement_detail:'magnesium',allergy:'no',routine:'fine'});
  assert.equal(r.type,'none');assert.equal(r.candidates.length,0);assert.match(r.message,/overlap/i);
});
pass('body wash mapping covers acne, inflamed acne, deep lumps and sensitive skin',()=>{
  const base={branch:'wash',wash_skin:'oily',wash_sensitivity:'rarely',wash_actives:'no',wash_skin_now:['none'],skin_condition:'no',wash_itch:'no',skin_reaction:'no',salicylate_allergy:'no',body_allergy:'no'};
  assert.equal(result('bodycare',{...base,wash_concern:'acne',acne_type:'comedones'}).candidates[0].id,'salicylic-bodywash');
  assert.equal(result('bodycare',{...base,wash_concern:'acne',acne_type:'inflamed',wash_skin:'dry'}).candidates[0].id,'salicylic-ceramide-bodywash');
  const bp=result('bodycare',{...base,wash_concern:'acne',acne_type:'inflamed'});assert.equal(bp.candidates[0].id,'benzoyl-bodywash');assert.ok(bp.cautions.some(x=>/bleach/i.test(x)));
  assert.equal(result('bodycare',{...base,wash_concern:'acne',acne_type:'deep'}).type,'safety');
  assert.equal(result('bodycare',{...base,wash_concern:'tan',wash_sensitivity:'very'}).candidates[0].id,'niacinamide-lotion');
});
pass('bodycare reaction and eczema are safety states',()=>{
  const wash={branch:'wash',wash_concern:'tan',wash_skin:'normal',wash_sensitivity:'rarely',wash_actives:'no',wash_skin_now:['none'],skin_condition:'no',wash_itch:'no',skin_reaction:'yes',salicylate_allergy:'no',body_allergy:'no'};
  assert.equal(result('bodycare',wash).type,'safety');
  const lotion={branch:'lotion',lotion_concern:'dryness',lotion_skin:'dry',lotion_area:'whole',after_bath:'tight',lotion_skin_status:'eczema',lotion_sensitivity:'rarely',skin_reaction:'no',body_allergy:'no',lotion_routine:'yes'};
  assert.equal(result('bodycare',lotion).type,'safety');
  const bodyQuestions=E.buildQuestions({mode:'category',category:'bodycare',answers:{branch:'wash'}},catalog);assert.ok(!bodyQuestions.some(q=>/pregnan|breastfeed/i.test(q.title)));
});
pass('lotion results choose urea, niacinamide and size variants from current catalogue',()=>{
  const base={branch:'lotion',lotion_skin:'dry',lotion_area:'spot',after_bath:'tight',lotion_skin_status:'none',lotion_sensitivity:'rarely',skin_reaction:'no',body_allergy:'no',lotion_routine:'yes'};
  assert.equal(result('bodycare',{...base,lotion_concern:'very_dry'}).candidates[0].id,'urea-20-lotion');
  assert.equal(result('bodycare',{...base,lotion_concern:'dryness',lotion_sensitivity:'sometimes'}).candidates[0].id,'urea-lotion');
  assert.equal(result('bodycare',{...base,lotion_concern:'tone',lotion_skin:'oily'}).candidates[0].id,'niacinamide-lotion');
  const m=result('bodycare',{...base,lotion_concern:'muscles',lotion_area:'whole'});assert.equal(m.candidates[0].product.variant,'300');
});
pass('specific body product check can recommend a better cross-type alternative',()=>{
  const r=E.evaluate({mode:'product',category:'bodycare',productId:'aha-bodywash',answers:{branch:'wash',wash_concern:'dry',wash_skin:'dry',wash_sensitivity:'rarely',wash_actives:'no',wash_skin_now:['none'],skin_condition:'no',wash_itch:'no',skin_reaction:'no',salicylate_allergy:'no',body_allergy:'no'}},catalog);
  assert.equal(r.type,'alternative');assert.equal(r.candidates[0].id,'urea-lotion');
});
pass('specific body product check can switch from a lotion listing to the wash branch',()=>{
  const r=E.evaluate({mode:'product',category:'bodycare',productId:'urea-lotion',answers:{branch:'wash',wash_concern:'acne',acne_type:'comedones',wash_skin:'oily',wash_sensitivity:'rarely',wash_actives:'no',wash_skin_now:['none'],skin_condition:'no',wash_itch:'no',skin_reaction:'no',salicylate_allergy:'no',body_allergy:'no'}},catalog);
  assert.equal(r.type,'alternative');assert.equal(r.candidates[0].id,'salicylic-bodywash');assert.ok(r.candidates.some(x=>x.id==='aha-bodywash'));
});
pass('hair concerns map to appropriate existing serum variants',()=>{
  const shared={hair_age:'adult',hair_concern:'growth',growth_noticing:'parting',growth_duration:'3to12',growth_trigger:['none'],growth_symptoms:['none'],growth_scalp:'normal',growth_treatment:'no',hair_allergy:'no',growth_sensitive:'no',growth_applicator:'rollon',growth_routine:'yes',hair_reaction:'no',hair_scalp_alarm:'no'};
  assert.equal(result('haircare',shared).candidates[0].id,'hair-growth-25');
  assert.equal(result('haircare',{...shared,growth_noticing:'shedding',growth_applicator:'dropper'}).candidates[0].id,'hair-growth-50');
  assert.equal(result('haircare',{hair_age:'adult',hair_concern:'strength',strength_issue:'breakage',hair_type:'straight',strand:'medium',treatments:['none'],strength_scalp:'normal',hair_allergy:'no',strength_sensitive:'no',hair_reaction:'no',hair_scalp_alarm:'no'}).candidates[0].id,'strength-serum-50');
  assert.equal(result('haircare',{hair_age:'adult',hair_concern:'strength',strength_issue:'breakage',hair_type:'curly',strand:'thick',treatments:['colour'],strength_scalp:'normal',hair_allergy:'no',strength_sensitive:'no',hair_reaction:'no',hair_scalp_alarm:'no'}).candidates[0].id,'strength-serum-100');
  const frizz=result('haircare',{hair_age:'adult',hair_concern:'frizz',frizz_level:'severe',hair_type:'wavy',frizz_cause:['heat'],frizz_roots:'yes',frizz_breakage:'no',hair_allergy:'no',frizz_sensitive:'no',hair_reaction:'no',hair_scalp_alarm:'no'});assert.equal(frizz.candidates[0].id,'frizz-serum');assert.ok(frizz.cautions.some(x=>/mid-lengths and ends/i.test(x)));
});
pass('hair safety gates and postpartum check-up guidance work',()=>{
  const a={hair_age:'adult',hair_concern:'growth',growth_noticing:'patchy',growth_duration:'over12',growth_trigger:['none'],growth_symptoms:['none'],growth_scalp:'normal',growth_treatment:'no',hair_allergy:'no',growth_sensitive:'no',growth_applicator:'rollon',growth_routine:'yes',hair_reaction:'no',hair_scalp_alarm:'no'};
  assert.equal(result('haircare',a).type,'safety');
  const post={...a,growth_noticing:'shedding',growth_trigger:['birth'],ack_checkup:'understand'};const r=result('haircare',post);assert.equal(r.type,'good');assert.ok(r.cautions.some(x=>/check-up/i.test(x)));
  const hairQuestions=E.buildQuestions({mode:'category',category:'haircare',answers:{hair_concern:'strength'}},catalog);assert.ok(!hairQuestions.some(q=>/pregnan|breastfeed/i.test(q.title)));
  assert.equal(result('haircare',{...post,hair_age:'under18'}).type,'safety');
  assert.equal(result('haircare',{...post,hair_allergy:'yes'}).type,'safety');
});
pass('specific hair product check identifies a different concern',()=>{
  const r=E.evaluate({mode:'product',category:'haircare',productId:'hair-growth-25',answers:{hair_age:'adult',hair_concern:'strength',strength_issue:'breakage',hair_type:'straight',strand:'medium',treatments:['none'],strength_scalp:'normal',hair_allergy:'no',strength_sensitive:'no',hair_reaction:'no',hair_scalp_alarm:'no'}},catalog);
  assert.equal(r.type,'alternative');assert.equal(r.candidates[0].id,'strength-serum-50');
});
pass('growth size/applicator variants are not presented as effectiveness alternatives',()=>{
  const r=E.evaluate({mode:'product',category:'haircare',productId:'hair-growth-25',answers:{hair_age:'adult',hair_concern:'growth',growth_noticing:'shedding',growth_duration:'3to12',growth_trigger:['none'],growth_symptoms:['none'],growth_scalp:'normal',growth_treatment:'no',hair_allergy:'no',growth_sensitive:'no',growth_applicator:'dropper',growth_routine:'yes',hair_reaction:'no',hair_scalp_alarm:'no'}},catalog);
  assert.equal(r.type,'good');assert.equal(r.candidates[0].id,'hair-growth-50');
});
pass('unsupported dandruff maps to a no-match result, not an unrelated serum',()=>{
  const r=result('haircare',{hair_age:'adult',hair_concern:'dandruff'});assert.equal(r.type,'none');assert.equal(r.candidates.length,0);
});
pass('category flows begin with requested concern prompts and clear stale answers',()=>{
  const s=E.createState('category','haircare');const qs=E.buildQuestions(s,catalog);assert.equal(qs[0].key,'hair_concern');
  const b=E.createState('category','bodycare');assert.equal(E.buildQuestions(b,catalog)[0].key,'branch');
  const h=E.createState('category','health');assert.equal(E.buildQuestions(h,catalog)[0].key,'goals');
  b.answers={branch:'wash',wash_concern:'acne',acne_type:'inflamed'};const old=E.buildQuestions(b,catalog);E.answer(b,'branch','lotion',old);assert.equal(b.answers.wash_concern,undefined);assert.equal(E.buildQuestions(b,catalog).some(x=>x.key==='lotion_concern'),true);
});
pass('all matched product IDs exist in the storefront catalogue',()=>{
  const known=new Set(catalog.map(p=>p.id));
  const scenarios=[
    ['health',{goals:['bones'],age:'adult',wellness_safety:['none'],supplements:'no',allergy:'no',routine:'fine'},{}],
    ['bodycare',{branch:'lotion',lotion_concern:'very_dry',lotion_skin:'dry',lotion_area:'spot',after_bath:'tight',lotion_skin_status:'none',lotion_sensitivity:'rarely',skin_reaction:'no',body_allergy:'no',lotion_routine:'yes'},{}],
    ['haircare',{hair_age:'adult',hair_concern:'frizz',frizz_level:'severe',hair_type:'curly',frizz_cause:['heat'],frizz_roots:'no',frizz_breakage:'no',hair_allergy:'no',frizz_sensitive:'no',hair_reaction:'no',hair_scalp_alarm:'no'},{}]
  ];
  for(const [c,a,e] of scenarios){const r=result(c,a,e);for(const item of r.candidates)assert.ok(known.has(item.id),item.id);}
});
pass('recommendation explanations use the customer answers and no safety result includes a recommendation',()=>{
  const body=result('bodycare',{branch:'wash',wash_concern:'acne',acne_type:'comedones',wash_skin:'dry',wash_sensitivity:'sometimes',wash_actives:'no',wash_skin_now:['none'],skin_condition:'no',wash_itch:'no',skin_reaction:'no',salicylate_allergy:'no',body_allergy:'no'});
  assert.match(body.candidates[0].reason,/body acne/i);assert.match(body.candidates[0].reason,/dry skin/i);assert.match(body.candidates[0].reason,/react to new products/i);
  const safe=result('health',{goals:['sleep'],age:'adult',wellness_safety:['pregnancy'],supplements:'no',allergy:'no'});assert.equal(safe.type,'safety');assert.equal(safe.candidates.length,0);
  const questions=E.buildQuestions({mode:'category',category:'haircare',answers:{hair_concern:'growth',growth_noticing:'shedding',growth_applicator:'rollon'}},catalog);assert.ok(questions.some(q=>q.key==='hair_rollon_pregnancy'));
});
