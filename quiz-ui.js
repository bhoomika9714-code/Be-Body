(function(){
  'use strict';
  const Engine=window.BWQuizEngine;
  const app=document.querySelector('#app');
  let state=null, productList=[];
  const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const money=n=>'₹'+Number(n||0).toLocaleString('en-IN');
  const categoryName=c=>({health:'Health & Fitness',bodycare:'Bodycare',haircare:'Haircare'}[c]||'Product discovery');
  const cartRows=()=>{try{return JSON.parse(localStorage.getItem('bw-cart-v2')||'[]')}catch(_e){return []}};
  function route(){const [path,query='']=location.hash.slice(1).split('?'),parts=path.split('/');return {route:parts[0]||'',parts,params:new URLSearchParams(query)}}
  function startFromRoute(r){
    if(r.route==='quiz-preview')return null;
    if(r.route!=='quiz')return null;
    const parts=r.parts,mode=parts[1]==='product'?'product':parts[1]==='category'?'category':'general';
    const id=mode==='product'?decodeURIComponent(parts[2]||''):'';
    const p=productList.find(x=>x.id===id);
    if(mode==='product'&&!p)return null;
    let category=mode==='product'?(r.params.get('category')||p.category):mode==='category'?(parts[2]||''):'';
    if(!['','health','bodycare','haircare'].includes(category))category='';
    if(p)category=p.category;
    const variant=r.params.get('variant')||'';
    const created=Engine.createState(mode,category,id,variant);
    created.productType=r.params.get('type')||'';
    created.productName=p?p.name:'';
    created.cartLineItemId=r.params.get('lineItemId')||'';
    created.cartQuantity=Math.max(1,Number(r.params.get('quantity')||1));
    created.returnHash=r.params.get('returnHash')||'#home';
    created.postPurchase=r.params.get('source')==='postpurchase';
    return created;
  }
  function optionMarkup(item,q,selected){
    const active=selected&&(q.kind==='multi'?selected.includes(item.value):selected===item.value);
    return '<button type="button" class="quiz-option'+(active?' is-selected':'')+'" data-q-answer="'+esc(item.value)+'" aria-pressed="'+!!active+'"><span class="quiz-option-mark">'+(q.kind==='multi'?(active?'✓':''):(active?'●':'○'))+'</span><span><b>'+esc(item.label)+'</b>'+(item.detail?'<small>'+esc(item.detail)+'</small>':'')+'</span></button>';
  }
  function preview(){
    app.innerHTML='<section class="quiz-preview"><div class="quiz-preview-inner"><div class="quiz-preview-head"><span class="eyebrow">DEVELOPMENT ENTRY</span><h1>Personalised product quiz</h1><p>Try the three category flows or check a specific item from the current catalogue. Quiz answers stay in this browser session only.</p></div><div class="quiz-preview-categories">'+['health','bodycare','haircare'].map(c=>'<a class="quiz-launch-card" href="#quiz/category/'+c+'"><span class="eyebrow">'+esc(categoryName(c))+'</span><b>Start the '+esc(categoryName(c))+' quiz</b><span>Open category-specific discovery →</span></a>').join('')+'</div><div class="quiz-preview-product"><div><span class="eyebrow">MODE C</span><h2>Check a specific product</h2><p>The quiz will ask what you actually need, then compare that with the product you chose.</p></div><div class="quiz-preview-controls"><label for="quiz-product-select">Product</label><select id="quiz-product-select">'+productList.map(p=>'<option value="'+esc(p.id)+'">'+esc(categoryName(p.category)+' · '+p.name+' · '+p.size)+'</option>').join('')+'</select><label for="quiz-variant-select">Variant</label><select id="quiz-variant-select"><option value="">Standard listing</option></select><button type="button" class="quiz-primary" id="quiz-launch-product">Check this product</button></div></div><div class="quiz-preview-foot"><a href="./index.html#home">← Return to storefront</a><span>No pop-ups or checkout changes are included in this phase.</span></div></div></section>';
    const productSel=document.querySelector('#quiz-product-select'),variantSel=document.querySelector('#quiz-variant-select');
    const fillVariants=()=>{const p=productList.find(x=>x.id===productSel.value);variantSel.innerHTML='<option value="">Standard listing</option>'+(p&&p.variants?p.variants.map(v=>'<option value="'+esc(v.id)+'">'+esc(v.label)+' · '+money(v.price)+'</option>').join(''):'');variantSel.disabled=!(p&&p.variants)};
    productSel.addEventListener('change',fillVariants);fillVariants();
    document.querySelector('#quiz-launch-product').addEventListener('click',()=>{const p=productList.find(x=>x.id===productSel.value),params=new URLSearchParams({category:p.category,type:p.group||p.category});if(variantSel.value)params.set('variant',variantSel.value);location.hash='#quiz/product/'+encodeURIComponent(p.id)+'?'+params.toString()});
  }
  function privacy(){return '<section class="quiz-shell"><div class="quiz-panel quiz-privacy"><div class="quiz-lock" aria-hidden="true"><svg viewBox="0 0 24 24"><rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/><path d="M12 14v3"/></svg></div><span class="eyebrow">A MORE PERSONAL ROUTINE</span><h1>Your privacy matters to us.</h1><p>Your answers are personal, and we respect that. They are used to help you discover products that may suit your individual needs. Your individual quiz responses will remain confidential and will not be shared with advertisers or used for unrelated marketing.</p><div class="quiz-privacy-note"><span>🔒</span><span>Answers stay in temporary application memory and are cleared when you exit or finish. Separate anonymous counters retain product-gap totals by category and reason code, and professional-referral totals by category only.</span></div><button type="button" class="quiz-primary" data-q-start>Let’s Get Started <span>→</span></button><button type="button" class="quiz-close" data-q-close>Close quiz</button></div><p class="quiz-disclaimer">Your answers are confidential. This quiz provides product guidance, not medical advice.</p></section>'}
  function currentQuestions(){return Engine.buildQuestions(state,productList)}
  function valid(q){const v=state.answers[q.key];if(q.kind==='multi')return Array.isArray(v)&&v.length>0;if(q.kind==='text')return typeof v==='string'&&v.trim().length>0;return !!v}
  function progress(qs,index){return Math.min(100,Math.round(((index+1)/Math.max(qs.length,1))*100))}
  function renderStep(){
    const qs=currentQuestions();
    if(!qs.length){finish();return}
    state.step=Math.min(Math.max(0,state.step),qs.length-1);
    const q=qs[state.step],selected=state.answers[q.key];
    const answered=valid(q),bar=progress(qs,state.step);
    let body='';
    if(q.kind==='text') body='<textarea class="quiz-free-text" data-q-text placeholder="'+esc(q.placeholder||'Type your answer')+'">'+esc(selected||'')+'</textarea><small class="quiz-field-note">This stays only in temporary memory and is never saved or sent.</small>';
    else body='<div class="quiz-options'+(q.kind==='multi'?' is-multi':'')+'">'+q.options.map(item=>optionMarkup(item,q,selected)).join('')+'</div>';
    if(q.kind==='multi')body+='<div class="quiz-select-note">'+esc(q.help||('Select up to '+q.max+'. Choose “None of these” on its own.'))+'</div>';
    const position=state.step+1;
    app.innerHTML='<section class="quiz-shell"><div class="quiz-panel"><div class="quiz-topline"><span class="eyebrow">'+esc(categoryName(state.category||state.answers.category))+(state.mode==='product'?' · PRODUCT CHECK':' · PERSONALIZED QUIZ')+'</span><button type="button" class="quiz-x" aria-label="Close quiz" data-q-close>×</button></div><div class="quiz-progress-meta"><span>Question '+position+' of '+qs.length+'</span><span>'+bar+'%</span></div><div class="quiz-progress"><span style="width:'+bar+'%"></span></div><div class="quiz-question"><h1>'+esc(q.title)+'</h1>'+(q.help?'<p>'+esc(q.help)+'</p>':'')+'</div>'+body+'<div class="quiz-navigation"><button type="button" class="quiz-back" data-q-back '+(state.step===0?'disabled':'')+'>← Back</button><button type="button" class="quiz-primary" data-q-next '+(!answered?'disabled':'')+'>'+(state.step===qs.length-1?'See my guidance':'Next')+' <span>→</span></button></div></div><p class="quiz-disclaimer">Your answers are confidential. This quiz provides product guidance, not medical advice.</p></section>';
    app.querySelectorAll('[data-q-answer]').forEach(button=>button.addEventListener('click',()=>selectAnswer(q,button.dataset.qAnswer)));
    const text=app.querySelector('[data-q-text]');if(text){text.addEventListener('input',()=>{Engine.answer(state,q.key,text.value,qs);const next=app.querySelector('[data-q-next]');next.disabled=!valid(q);});}
  }
  function selectAnswer(q,value){
    let current=state.answers[q.key];
    if(q.kind==='multi'){
      let next=Array.isArray(current)?current.slice():[];
      const exclusive=q.exclusive||['none'];
      if(exclusive.includes(value)){next=next.includes(value)?[]:[value];}
      else {next=next.filter(x=>!exclusive.includes(x));next=next.includes(value)?next.filter(x=>x!==value):next.length<(q.max||99)?next.concat(value):next;}
      Engine.answer(state,q.key,next,currentQuestions());
    }else Engine.answer(state,q.key,value,currentQuestions());
    renderStep();
  }
  function finish(){
    const result=Engine.evaluate(state,productList);
    if(result.referral)Engine.trackReferral(result.category);
    try{if(result.category)sessionStorage.setItem('bw-quiz-complete-'+result.category,'1')}catch(_e){}
    window.dispatchEvent(new CustomEvent('bw:quizcompleted',{detail:{category:result.category||'',postPurchase:!!state.postPurchase,resultType:result.type}}));
    state.answers={};
    state.questions=[];
    state.step=0;
    state.result=result;
    renderResult();
  }
  function productCard(item,label='Recommended for you',actions=true){
    const p=productList.find(x=>x.id===item.id);if(!p)return '';
    const picked=Engine.productMatch(productList,item.id,item.variant||'');if(!picked)return '';
    const inCart=cartRows().find(r=>r.id===picked.id&&(r.variant||'')===(picked.variant||''));
    const checkedInCart=state.result&&state.result.type==='good'?originalCartRow():null;
    const familyInCart=checkedInCart&&familyId(checkedInCart.id)===familyId(picked.id);
    const cta=!actions?'':inCart||familyInCart?'<a class="quiz-product-cta quiz-outline" href="#cart">Keep This Product &amp; Continue to Cart</a>':'<button type="button" class="quiz-product-cta" data-add="'+esc(p.id)+'" data-variant="'+esc(picked.variant)+'" data-quiz-recommendation>Add to cart</button>';
    const education=window.BWQuizEducation&&window.BWQuizEducation.products[p.id];
    const reasonBlock='<section class="quiz-education-block"><h4>Why This May Suit You</h4><p>'+esc(item.reason||'Based on your answers, this product may suit your needs.')+'</p></section>';
    const ingredientBlock=education&&education.ingredients&&education.ingredients.length?'<section class="quiz-education-block"><h4>Meet the Ingredients That Make a Difference</h4><div class="quiz-ingredient-cards">'+education.ingredients.slice(0,3).map(x=>'<article class="quiz-ingredient-card"><b>'+esc(x.name+(x.concentration?' · '+x.concentration:''))+'</b><p>'+esc(x.function)+'</p><small>'+esc(x.relevance||'Selected for the product purpose shown on the official listing.')+'</small></article>').join('')+'</div>'+(education.reviewNote?'<p class="quiz-source-note">'+esc(education.reviewNote)+'</p>':'')+'</section>':'<section class="quiz-education-block"><h4>Ingredient information</h4><p>Key ingredient details are not verified for this result, so unconfirmed claims are omitted.</p></section>';
    const expectBlock='<section class="quiz-education-block"><h4>What You Can Expect</h4><p>'+esc(education&&education.expectation||'The official listing describes this product for its stated purpose. Individual results vary; the quiz cannot predict an outcome.')+'</p></section>';
    const howBlock='<section class="quiz-education-block"><h4>How to Get Started</h4><p>'+esc(education&&education.use||'Follow the current pack directions and check the official product page before use.')+'</p>'+(education&&education.precautions?'<small>'+esc(education.precautions)+'</small>':'')+'<p class="quiz-source-link"><a target="_blank" rel="noreferrer" href="'+esc(education?education.source:'#')+'">Check official product details ↗</a></p></section>';
    const selector=item.variantSelector&&p.variants?'<label class="quiz-variant-label">Choose size <select data-q-alt-variant>'+p.variants.map(v=>'<option value="'+esc(v.id)+'" '+(v.id===(item.variant||'')?'selected':'')+'>'+esc(v.label)+' · '+money(v.price)+'</option>').join('')+'</select></label><label class="quiz-variant-confirm"><input type="checkbox" data-q-variant-confirm> I confirm this size or variant</label>':'';
    return '<article class="quiz-product-card" data-q-card="'+esc(label)+'"><div class="quiz-product-image"><img src="'+esc(picked.image)+'" alt="'+esc(picked.name)+'" loading="lazy"></div><div class="quiz-product-info"><span class="eyebrow">'+esc(label)+'</span><h3>'+esc(picked.name)+'</h3><div class="quiz-product-size">'+esc(picked.size)+'</div><div class="quiz-product-price">'+money(picked.price)+'</div><p class="quiz-product-description">'+esc(p.description||'')+'</p>'+selector+cta+' <a class="quiz-view-product" href="#product/'+esc(p.id)+'">View product</a></div><div class="quiz-product-education">'+reasonBlock+ingredientBlock+expectBlock+howBlock+'</div></article>';
  }
  function familyId(id){return ({'hair-growth-25':'hair-growth','hair-growth-50':'hair-growth','strength-serum-100':'strength-serum','strength-serum-50':'strength-serum'}[id]||id);}
  function productFact(id,variant=''){if(id==='hair-growth-25')return 'Official roll-on listing: 3% rosemary, 3% Redensyl, 2% Anagain and 2% Aminexil. The quiz selects this applicator for precise application, not as a stronger formula.';if(id==='hair-growth-50')return 'Official dropper listing: 1% rosemary, 3% Redensyl, 2% Anagain and 2% Aminexil. The quiz selects size and applicator by preference, not as a claim of greater effectiveness.';return ({
    'magnesium-gummies':'Official listing: five forms of magnesium with vitamins B6, D3 and B9. Marketed for sleep support; not a treatment for a sleep disorder.',
    'calcium-gummies':'Official ingredient list includes calcium (tricalcium phosphate), vitamin D3 and vitamin B12. The listing positions it for bone support.',
    'multivitamin-gummies':'Official listing includes iron, folate, zinc and multiple vitamins. Check supplement overlap and the current label before use.',
    'glutathione-gummies':'Official listing includes glutathione and vitamins. Evidence that oral glutathione visibly changes skin is limited; avoid expecting dramatic results.',
    'aha-bodywash':'Official listing describes AHA/BHA exfoliation and names glycolic, lactic and salicylic acids. Exfoliating acids can increase sun sensitivity.',
    'salicylic-ceramide-bodywash':'Official listing names salicylic acid, a glycerin-ceramide complex and chamomile; it is positioned for body acne with moisture support.',
    'salicylic-bodywash':'The listing names 1% salicylic acid and positions it for body acne and clogged pores.',
    'benzoyl-bodywash':'Official listing names 2.5% benzoyl peroxide with aloe vera, centella and glycerin. It can irritate or dry skin and may bleach fabrics.',
    'urea-lotion':'Official listing names 10% urea and positions it for mild to moderate dry skin.',
    'urea-20-lotion':'Official listing names 20% urea and positions it for dry to very dry skin; it is the stronger formula and can sting.',
    'niacinamide-lotion':'Official listing names 10% niacinamide and aloe vera. It is an everyday body lotion, not a spot treatment for scars or long-standing pigmentation.',
    'magnesium-lotion':'Official listing names magnesium chloride and positions the lotion for muscle soreness. Evidence for magnesium absorbed through skin is limited.',
    'hair-growth-25':'The official listing identifies this roll-on for hair thinning. It is cosmetic guidance only and does not address medical causes of hair loss.',
    'hair-growth-50':'The official listing identifies this dropper for hair thinning. It is cosmetic guidance only and does not address medical causes of hair loss.',
    'strength-serum-100':'Official listing names argan, olive, sunflower and jojoba oils and positions the serum for frizz and dry or damaged lengths.',
    'strength-serum-50':'Official listing names argan, olive, sunflower and jojoba oils and positions the serum for frizz and dry or damaged lengths.',
    'frizz-serum':'Official listing describes a two-layer biphasic serum with keratin, ceramide NP, hemisqualane and panthenol. Shake before use; apply from mid-lengths to ends.'
  })[id]||'';}
  function productIngredients(id){return ({
    'hair-growth-25':`Aqua, Propanediol, Butylene Glycol, Propylene Glycol, Glycerin (and) Aqua (and) Sodium Metabisulfite (and) Larix Europaea Wood Extract (and) Glycine (and) Zinc Chloride (and) Camellia Sinensis Leaf Extract (Redensyl), Trigonella Foenum-Graecum (Fenugreek) Seed Extract, Diaminopyrimidine Oxide (Aminexil), Pisum Sativum (Pea) Sprout Extract (and) Phenoxyethanol (and) Sodium Benzoate (and) Aqua (Anagain), Butylene Glycol (and) Aqua (and) PPG-26-Buteth-26 (and) PEG-40 Hydrogenated Castor Oil (and) Apigenin (and) Oleanolic Acid (and) Biotinoyl Tripeptide-1 (Procapil), Phenoxyethanol (and) Ethylhexylglycerin, Red Clover Extract, Rosmarinus Officinalis (Rosemary) Leaf Extract, D-Panthenol, Glycerin, Moringa Oleifera (Moringa) Leaf Extract, Ethylenediaminetetraacetic Acid, Propanediol (and) Aqua (and) Arginine (and) Lactic Acid (and) Glycine Soja (Soybean) Germ Extract (and) Triticum Vulgare (Wheat) Germ Extract (and) Scutellaria Baicalensis Root Extract (and) Sodium Benzoate (and) Gluconolactone (and) Calcium Gluconate (Baicapil), Serenoa Serrulata (Saw Palmetto) Fruit Extract, Fragrance, CI 19140, CI 42090.`,
    'hair-growth-50':`Aqua, Propanediol, Butylene Glycol, Propylene Glycol, Glycerin (and) Aqua (and) Sodium Metabisulfite (and) Larix Europaea Wood Extract (and) Glycine (and) Zinc Chloride (and) Camellia Sinensis Leaf Extract (Redensyl), Trigonella Foenum-Graecum (Fenugreek) Seed Extract, Diaminopyrimidine Oxide (Aminexil), Pisum Sativum (Pea) Sprout Extract (and) Phenoxyethanol (and) Sodium Benzoate (and) Aqua (Anagain), Butylene Glycol (and) Aqua (and) PPG-26-Buteth-26 (and) PEG-40 Hydrogenated Castor Oil (and) Apigenin (and) Oleanolic Acid (and) Biotinoyl Tripeptide-1 (Procapil), Phenoxyethanol (and) Ethylhexylglycerin, Red Clover Extract, Rosmarinus Officinalis (Rosemary) Leaf Extract, D-Panthenol, Glycerin, Moringa Oleifera (Moringa) Leaf Extract, Ethylenediaminetetraacetic Acid, Propanediol (and) Aqua (and) Arginine (and) Lactic Acid (and) Glycine Soja (Soybean) Germ Extract (and) Triticum Vulgare (Wheat) Germ Extract (and) Scutellaria Baicalensis Root Extract (and) Sodium Benzoate (and) Gluconolactone (and) Calcium Gluconate (Baicapil), Serenoa Serrulata (Saw Palmetto) Fruit Extract, Fragrance, CI 19140, CI 42090.`,
    'strength-serum-100':`Cyclopentasiloxane, Dimethiconol, Phenyl Trimethicone, Simmondsia Chinensis (Jojoba) Seed Oil, Perfume, Argania Spinosa Kernel (Argan) Oil, Olea Europaea (Olive) Fruit Oil, Helianthus Annuus (Sunflower) Seed Oil.`,
    'strength-serum-50':`Cyclopentasiloxane, Dimethiconol, Phenyl Trimethicone, Simmondsia Chinensis (Jojoba) Seed Oil, Perfume, Argania Spinosa Kernel (Argan) Oil, Olea Europaea (Olive) Fruit Oil, Helianthus Annuus (Sunflower) Seed Oil.`,
    'frizz-serum':`Cyclopentasiloxane, Aqua, Dimethicone (and) Dimethiconol, Phenyl Trimethicone, Dicaprylyl Ether, Dimethicone, C13-15 Alkane (Hemisqualane), Glycerin, Octyl Triethoxy Silane (and) Isononyl Isononanoate (and) Hydrolysed Keratin Nanopeptides (and) PEG-8 (and) Tocopherol (and) Ascorbyl Palmitate (and) Ascorbic Acid (and) Citric Acid, Propanediol, Argania Spinosa Kernel Oil (Argan Oil), Camellia Oleifera Seed Oil (Camellia Oil), Cocos Nucifera (Coconut) Oil, Ethylhexyl Methoxycinnamate, Niacinamide, Simmondsia Chinensis Seed Oil (Jojoba Oil), Panthenol, Tocopheryl Acetate, Ceramide NP, Sodium Benzoate, Potassium Sorbate, Fragrance, Sodium Chloride, Pink glitter, CI 16035.`
  })[id]||'';}
  function originalCard(){
    const item=state.result.original;if(!item)return '';
    const match=cartRows().find(r=>r.id===item.id&&(r.variant||'')===(item.variant||''));if(!match)return '';
    const actual=Engine.productMatch(productList,match.id,match.variant||'');if(!actual)return '';
    return '<div class="quiz-selected-in-cart"><span class="eyebrow">THE PRODUCT YOU CHECKED IS IN YOUR BAG</span><b>'+esc(actual.name)+' · '+esc(actual.size)+' · Qty '+match.qty+'</b><p>We have not changed your bag. You can remove this item if you choose.</p><button type="button" class="quiz-outline" data-q-remove="'+esc(match.id)+'" data-variant="'+esc(match.variant)+'">Remove Product from Cart</button> <a class="quiz-view-product" href="#cart">Close and Review Cart</a></div>';
  }
  function originalCartRow(){
    if(!state||!state.result||!state.result.original)return null;
    const item=state.result.original,rows=cartRows();
    if(state.cartLineItemId){const exact=rows.find(r=>r.id+'::'+(r.variant||'')===state.cartLineItemId);if(exact)return exact;}
    return rows.find(r=>r.id===item.id&&(r.variant||'')===(item.variant||''))||null;
  }
  function renderResult(){
    const r=state.result;
    let content='';
    if(r.type==='safety'){
      content='<div class="quiz-result-copy"><span class="eyebrow">A PROFESSIONAL CHECK IS THE SAFER NEXT STEP</span><h1>Your wellbeing comes first.</h1><p>'+esc(r.message)+'</p><div class="quiz-safety-message">'+esc(r.safetyText)+'</div><div class="quiz-urgent-note">'+esc(r.urgentText)+'</div>'+originalCard()+'</div>';
    }else if(r.type==='alternative'){
      const alt=r.candidates[0],original=r.original;
      alt.variantSelector=!!(productList.find(p=>p.id===alt.id)||{}).variants;
      const row=originalCartRow(),keepTarget=row?'#cart':'#product/'+esc(original?original.id:alt.id);
      content='<div class="quiz-result-copy"><span class="eyebrow">A DIFFERENT OPTION MAY FIT BETTER</span><h1>We think there’s a better match for you.</h1><p>Based on your answers, another product may be more suitable for your concerns and needs.</p></div><div class="quiz-comparison">'+(original?productCard({id:original.id,variant:original.variant,reason:'This is the item you asked us to check. Based on your answers, it may not be the closest fit for your current concern.'},'PRODUCT YOU CHECKED',false):'')+productCard(alt,'RECOMMENDED ALTERNATIVE',false)+'</div><div class="quiz-result-actions"><button type="button" class="quiz-primary" data-q-switch '+(alt.variantSelector?'disabled':'')+'>'+(row?'Switch to Recommended Product':'Add Recommended Product to Bag')+'</button><a class="quiz-outline" href="'+keepTarget+'">Keep My Original Product</a></div>';
    }else if(r.type==='none'){
      const other=['health','bodycare','haircare'].filter(c=>c!==r.category);
      content='<div class="quiz-result-copy"><span class="eyebrow">NO SUITABLE CURRENT MATCH</span><h1>We haven’t found the right match for you yet.</h1><p>Based on your answers, none of our current products appears to be a suitable match for your needs. We’d rather be transparent than recommend something unrelated.</p>'+(r.message&&r.message!=='Based on your answers, none of our current products appears to be a suitable match. We’d rather be transparent than recommend something that may not work for you.'?'<div class="quiz-safety-message">'+esc(r.message)+'</div>':'')+originalCard()+'</div><div class="quiz-result-actions"><button type="button" class="quiz-outline" data-q-restart>Retake the quiz</button>'+other.map(c=>'<a class="quiz-outline" href="#quiz/category/'+c+'">Explore '+esc(categoryName(c))+'</a>').join('')+'<a class="quiz-view-product" href="#home">Continue browsing</a></div>';
    }else{
      content='<div class="quiz-result-copy"><span class="eyebrow">BASED ON YOUR ANSWERS</span><h1>We’ve found a match for you!</h1><p>Based on your answers, here’s a product that may work well for your individual needs.</p></div><div class="quiz-result-products">'+r.candidates.map((p,i)=>productCard(p,'SUGGESTION '+(i+1))).join('')+'</div>';
    }
    const cautions=r.cautions&&r.cautions.length?'<div class="quiz-cautions"><h2>Helpful notes</h2><ul>'+r.cautions.map(c=>'<li>'+esc(c)+'</li>').join('')+'</ul></div>':'';
    const extras=r.type==='safety'?'':cautions;
    app.innerHTML='<section class="quiz-shell quiz-result-shell"><div class="quiz-panel quiz-result-panel"><div class="quiz-topline"><span class="eyebrow">'+esc(categoryName(r.category))+' · QUIZ GUIDANCE</span><button type="button" class="quiz-x" aria-label="Close quiz" data-q-close>×</button></div>'+content+extras+'<div class="quiz-result-footer"><button type="button" class="quiz-outline" data-q-restart>Retake quiz</button><a class="quiz-view-product" href="#home">Return to storefront</a></div></div><p class="quiz-disclaimer">Your answers are confidential. This quiz provides product guidance, not medical advice.</p></section>';
    const remove=app.querySelector('[data-q-remove]');if(remove)remove.addEventListener('click',()=>{if(window.BWCartApi)window.BWCartApi.remove(remove.dataset.qRemove,remove.dataset.variant);renderResult();});
    const variantSelect=app.querySelector('[data-q-alt-variant]');if(variantSelect)variantSelect.addEventListener('change',()=>{const candidate=r.candidates[0],picked=Engine.productMatch(productList,candidate.id,variantSelect.value);candidate.variant=variantSelect.value;candidate.product=picked;renderResult();app.querySelector('[data-q-alt-variant]')?.focus()});
    const variantConfirm=app.querySelector('[data-q-variant-confirm]'),switchButton=app.querySelector('[data-q-switch]');if(variantConfirm&&switchButton)variantConfirm.addEventListener('change',()=>{switchButton.disabled=!variantConfirm.checked});
    if(switchButton)switchButton.addEventListener('click',()=>{const candidate=r.candidates[0];if(!candidate||switchButton.disabled)return;const row=originalCartRow();if(row&&window.BWCartApi)window.BWCartApi.replace(row.id,row.variant,candidate.id,candidate.variant,row.qty);else if(window.BWCartApi)window.BWCartApi.add(candidate.id,candidate.variant,1);window.dispatchEvent(new CustomEvent('bw:toast',{detail:{message:row?"We've updated your cart with your recommended product.":'Recommended product added to your cart.'}}));location.hash='#cart'});
  }
  function sync(){
    productList=Array.isArray(window.BWProducts)?window.BWProducts:[];
    const r=route();
    if(r.route==='quiz-preview'){state=null;preview();return;}
    if(r.route!=='quiz'){state=null;return;}
    if(!state||state.routeHash!==location.hash){state=startFromRoute(r);if(state)state.routeHash=location.hash;}
    if(!state){app.innerHTML='<section class="quiz-shell"><div class="quiz-panel"><h1>Quiz link unavailable</h1><p>The selected product could not be found in the current catalogue.</p><a class="quiz-primary" href="#quiz-preview">Open quiz preview</a></div></section>';return;}
    if(state.result){renderResult();return;}
    if(!state.privacyAccepted){app.innerHTML=privacy();app.querySelector('[data-q-start]').addEventListener('click',()=>{state.privacyAccepted=true;renderStep();});app.querySelector('[data-q-close]').addEventListener('click',close);return;}
    renderStep();
  }
  function close(){const target=state&&state.returnHash||'#home';state=null;if(window.BWJourney&&window.BWJourney.closeQuiz)window.BWJourney.closeQuiz(target);else location.hash=target;}
  document.addEventListener('click',e=>{
    if(e.target.closest('[data-q-close]')){close();return;}
    if(e.target.closest('[data-q-back]')){if(state&&state.step>0){state.step--;renderStep();}return;}
    if(e.target.closest('[data-q-next]')){if(!state)return;const qs=currentQuestions(),q=qs[state.step];if(!q||!valid(q))return;if(state.step>=qs.length-1)finish();else{state.step++;renderStep();}return;}
    if(e.target.closest('[data-q-restart]')){if(state){state.answers={};state.result=null;state.step=0;state.privacyAccepted=true;renderStep();}return;}
  });
  window.addEventListener('hashchange',sync);
  sync();
})();
