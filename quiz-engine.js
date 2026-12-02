(function (root, factory) {
  const api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root) root.BWQuizEngine = api;
})(typeof window !== 'undefined' ? window : null, function () {
  'use strict';
  const opt = (value, label, detail) => ({ value, label, detail });
  const q = (key, title, options, extra={}) => ({ key, title, options: options.map(x=>Array.isArray(x)?opt(...x):opt(x,x)), kind:'single', required:true, ...extra });
  const yn = [['no','No'],['yes','Yes'],['unsure','Not sure']];
  const none = (title='None of these') => opt('none',title);
  const deepClone = x => JSON.parse(JSON.stringify(x));
  const productsById = (catalog,id) => (catalog||[]).find(p=>p.id===id);
  const bodyTypeFor = (p) => p && p.group==='washes' ? 'wash' : 'lotion';
  const list = values => values.filter(x=>x && x!=='none');

  function createState(mode='general', category='', productId='', variant='') {
    return { mode, category:category||'', productId:productId||'', variant:variant||'', answers:{}, step:0, privacyAccepted:false, questions:[], result:null };
  }
  function buildQuestions(s, catalog=[]) {
    const a=s.answers||{}, out=[];
    if (!s.category && s.mode==='general') out.push(q('category','Which area would you like help with?',[['health','Health & Fitness'],['bodycare','Bodycare'],['haircare','Haircare']]));
    const category=s.category||a.category;
    if (!category) return out;
    if (category==='health') {
      out.push(q('goals',s.mode==='product'?'What would you like support with?':'What would you like support with?',[['bones','Stronger bones and joints'],['sleep','Better sleep or winding down'],['energy','Energy and everyday nutrition'],['glow','Glowing, nourished-looking skin'],['other','Something else (hair, weight, muscle gain, immunity, etc.)']],{kind:'multi',max:2,help:'Choose up to two goals. We’ll use these to decide which questions apply.'}));
      const goals=a.goals||[];
      if(goals.includes('bones')) out.push(q('bone_followup','What best describes your bone or joint goal?',[['stiffness','Occasional joint stiffness or aches'],['dairy','I don’t get much dairy or calcium'],['sun','I’m indoors most of the day with little sun'],['prevention','Just prevention']],{kind:'multi',max:4}));
      if(goals.includes('sleep')) out.push(q('sleep_followup','What is affecting your sleep?',[['falling','Trouble falling asleep'],['waking','I wake up at night'],['schedule','Irregular schedule, shifts or late nights'],['stress','Tense or stressed at night']],{kind:'multi',max:4}));
      if(goals.includes('energy')) out.push(q('energy_followup','What best describes your energy or nutrition goal?',[['tired','I feel tired often'],['variety','My diet isn’t very varied'],['vegetarian','I’m vegetarian or vegan'],['iron_history','Heavy periods or low iron in the past']],{kind:'multi',max:4}));
      if(goals.includes('glow')) out.push(q('glow_followup','What are you hoping to support?',[['dull','Skin looks dull'],['tone','Uneven tone'],['nourishment','General skin nourishment']],{kind:'multi',max:3}));
      out.push(q('age','Which age group are you in?',[['under18','Under 18'],['adult','18 to 50'],['over50','Over 50']]));
      out.push(q('wellness_safety','Is there anything we should keep in mind before suggesting a supplement?',[['pregnancy','I am pregnant, breastfeeding or planning a pregnancy.'],['medication','I currently take prescription medication.'],['condition','I have an existing medical condition.'],['none','None of the above.'],['prefer','Prefer not to say.']],{kind:'multi',max:5,exclusive:['none','prefer'],help:'Choose all that apply. “None of the above” and “Prefer not to say” can’t be combined with other choices.'}));
      out.push(q('supplements','Are you already taking other supplements, such as calcium, iron, multivitamins or sleep aids?',[['no','No'],['yes','Yes'],['unsure','Not sure']]));
      if(a.supplements==='yes') out.push({key:'supplement_detail',title:'Which supplements are you currently taking?',kind:'text',required:true,placeholder:'List the product or ingredient names you know.'});
      out.push(q('allergy','Any known allergies or dietary needs, such as gelatin, nuts, soy, gluten or vegetarian-only?', [['no','No known allergies or dietary needs'],['yes','Yes'],['unsure','Not sure']]));
      if(a.allergy==='yes') out.push({key:'allergy_detail',title:'What allergy or dietary need should we know about?',kind:'text',required:true,placeholder:'Please list what you know.'});
      out.push(q('routine','How do you feel about taking a gummy daily for 2 to 3 months?',[['fine','That’s fine'],['unsure','Not sure'],['fast','I want quick results']]));
      return out;
    }
    if (category==='bodycare') {
      let branch=a.branch;
      out.push(q('branch','What are you looking for?',[['wash','Body Wash'],['lotion','Body Lotion']]));
      branch=branch||a.branch;
      if(branch==='wash'){
        out.push(q('wash_concern','What is your main concern?',[['acne','Back or body acne'],['marks','Dark marks left after pimples'],['tan','Tan or dull skin'],['bumps','Rough, bumpy texture on arms or thighs'],['dry','Dry, flaky or itchy skin'],['other','Something else']]));
        if(a.wash_concern==='other') out.push(q('wash_gap','Which area were you hoping to find help with?',[['sun','Body sunscreen'],['foot','Foot or heel care'],['other','Something else']]));
        if(a.wash_concern==='acne') out.push(q('acne_type','What do the spots mostly look like?',[['comedones','Blackheads or whiteheads'],['inflamed','Red, inflamed pimples'],['deep','Large, painful, deep lumps'],['marks','Dark marks left after pimples']]));
        out.push(q('wash_skin','What is your skin type?',[['dry','Dry'],['normal','Normal'],['oily','Oily'],['combo','Combination']]));
        out.push(q('wash_sensitivity','How sensitive is your skin?',[['rarely','Rarely reacts'],['sometimes','Sometimes stings or goes red'],['very','Very sensitive']]));
        out.push(q('wash_actives','Are you using prescription acne treatment, retinoids or other strong actives on your body?',[['no','No'],['yes','Yes'],['unsure','Not sure']]));
        out.push(q('wash_skin_now','Is the skin you would use it on…?',[['none','None of these'],['broken','Broken'],['sunburnt','Sunburnt'],['rash','Rashy or irritated'],['shaved','Freshly shaved'],['waxed','Freshly waxed']],{kind:'multi',max:6,help:'Select all that apply. These are separate checks because the safest next step differs.'}));
        out.push(q('skin_condition','Do you have diagnosed or suspected eczema, psoriasis or dermatitis?',[['no','No'],['yes','Yes'],['unsure','Not sure']]));
        out.push(q('wash_itch','Is the itching intense or persistent?',[['no','No'],['yes','Yes'],['unsure','Not sure']]));
        out.push(q('skin_reaction','Have you ever had a serious reaction to a skincare product, such as swelling, a severe rash, infection or wounds?',[['no','No'],['mild','Mild irritation only'],['yes','Yes, a serious reaction']]));
        out.push(q('salicylate_allergy','Do you have a known aspirin or salicylate allergy?',[['no','No'],['yes','Yes'],['unsure','Not sure']]));
        out.push(q('body_allergy','Do you have any known allergy to skincare ingredients or fragrance?',[['no','No known ingredient allergies'],['yes','Yes'],['unsure','Not sure']]));
        if(a.body_allergy==='yes') out.push({key:'body_allergy_detail',title:'Which ingredient or fragrance are you allergic to?',kind:'text',required:true,placeholder:'Enter only what you know; do not include personal details.'});
      }
      if(branch==='lotion'){
        out.push(q('lotion_concern','What is your main concern?',[['dryness','General dryness'],['very_dry','Very dry, thick, rough skin on elbows, knees or heels'],['bumps','Small rough bumps on arms or thighs'],['tone','Dull or uneven skin tone, or dark marks'],['muscles','Sore muscles or winding down at night'],['other','Something else']]));
        if(a.lotion_concern==='other') out.push(q('lotion_gap','Which area were you hoping to find help with?',[['sun','Body sunscreen'],['foot','Foot or heel care'],['fragrance_free','Fragrance-free body care'],['other','Something else']]));
        out.push(q('lotion_skin','What is your skin type?',[['dry','Dry'],['normal','Normal'],['oily','Oily'],['combo','Combination']]));
        out.push(q('lotion_area','Where will you use it?',[['whole','Whole body'],['limbs','Arms and legs'],['spot','Elbows, knees or heels only']]));
        out.push(q('after_bath','How does your skin feel after a bath?',[['tight','Tight'],['normal','Normal'],['greasy','Oily or greasy']]));
        out.push(q('lotion_skin_status','Is your skin…?',[['none','None of these'],['mild_cracks','Mildly cracked'],['deep_cracks','Deeply cracked or bleeding'],['eczema','Affected by diagnosed or suspected eczema, psoriasis or dermatitis']]));
        out.push(q('lotion_sensitivity','How does your skin react to new products?',[['rarely','Rarely reacts'],['sometimes','Sometimes stings or goes red'],['very','Very sensitive']]));
        out.push(q('skin_reaction','Have you had a serious reaction to a skincare product before?',[['no','No'],['mild','Mild irritation only'],['yes','Yes, a serious reaction']]));
        out.push(q('body_allergy','Do you have any known allergy to skincare ingredients or fragrance?',[['no','No known ingredient allergies'],['yes','Yes'],['unsure','Not sure']]));
        if(a.body_allergy==='yes') out.push({key:'body_allergy_detail',title:'Which ingredient or fragrance are you allergic to?',kind:'text',required:true,placeholder:'Enter only what you know; do not include personal details.'});
        if(a.lotion_concern==='tone') out.push(q('tone_duration','Are the darker patches deep or long-standing?',[['no','No / not sure'],['yes','Yes']]));
        out.push(q('lotion_routine','Are you comfortable using a lotion daily for 8 to 12 weeks to see a difference?',[['yes','Yes'],['maybe','Maybe'],['fast','I want fast results']]));
      }
      return out;
    }
    if(category==='haircare'){
      out.push(q('hair_concern','What would you like help with?',[['growth','Hair fall, thinning or slow growth'],['strength','Breakage, weak or brittle hair'],['frizz','Frizz or damaged, rough hair'],['other','Something else']]));
      const concern=a.hair_concern;
      if(concern==='other'){out.push(q('hair_gap','Which area are you looking for help with?',[['dandruff','Dandruff or scalp care'],['greying','Hair greying or colour concerns'],['other','Something else']]));return out;}
      out.push(q('hair_age','Which age group are you in?',[['under18','Under 18'],['adult','18 or over'],['unsure','Prefer not to say / not sure']]));
      if(concern==='growth'){
        out.push(q('growth_noticing','What are you noticing?',[['parting','Thinning at the parting or crown'],['shedding','More strands falling in the shower or on the comb'],['hairline','Hairline receding'],['patchy','Patchy bald spots'],['slow','Hair just seems to grow slowly']]));
        out.push(q('growth_duration','How long has this been going on?',[['under3','Under 3 months'],['3to12','3 to 12 months'],['over12','Over a year'],['sudden','It started suddenly, with heavy shedding']]));
        out.push(q('growth_trigger','Did anything happen in the 3 to 6 months before it started?',[['illness','Illness, fever or surgery'],['birth','Childbirth'],['stress','A lot of stress'],['diet','Crash diet or weight loss'],['medicine','A new medicine'],['none','Nothing I can think of']],{kind:'multi',max:6}));
        out.push(q('growth_symptoms','Do you also have any of these?',[['tired','Constant tiredness'],['periods','Irregular periods'],['weight','Sudden weight changes'],['cold','Feeling cold or very dry skin'],['none','None of these']],{kind:'multi',max:5}));
        out.push(q('growth_scalp','How does your scalp feel?',[['normal','Normal'],['oily','Oily'],['dry','Dry or flaky'],['alarm','Itchy, red, sore or with sores']]));
        out.push(q('growth_treatment','Are you using prescription hair treatment or other strong products on your scalp, such as minoxidil, finasteride or steroids?',[['no','No'],['yes','Yes'],['unsure','Not sure']]));
        out.push(q('growth_sensitive','Would you describe your scalp as sensitive?',[['no','No'],['yes','Yes'],['unsure','Not sure']]));
        out.push(q('growth_applicator','Which application would you prefer?',[['rollon','Roll-on, for precise application'],['dropper','Dropper, for wider areas'],['no_pref','No preference']]));
        out.push(q('growth_routine','Can you use it consistently for 3 to 6 months?',[['yes','Yes'],['maybe','Maybe'],['fast','I want fast results']]));
      } else if(concern==='strength'){
        out.push(q('strength_issue','What is happening with your hair?',[['breakage','Breakage or split ends'],['weak','Weak, brittle hair'],['rough','Dry, rough hair'],['fine','Fine hair that lacks body']]));
        out.push(q('hair_type','What is your hair type?',[['straight','Straight'],['wavy','Wavy'],['curly','Curly'],['coily','Coily']]));
        out.push(q('strand','How thick are your strands?',[['fine','Fine'],['medium','Medium'],['thick','Thick']]));
        out.push(q('treatments','Do you regularly use any of these?',[['heat','Heat styling'],['colour','Colouring or bleaching'],['chemical','Chemical straightening or smoothing'],['none','None']],{kind:'multi',max:4}));
        out.push(q('strength_scalp','How is your scalp?',[['normal','Normal'],['oily','Oily'],['dry','Dry'],['irritated','Irritated or flaky']]));
        out.push(q('strength_sensitive','Would you describe your scalp as sensitive?',[['no','No'],['yes','Yes'],['unsure','Not sure']]));
      } else if(concern==='frizz'){
        out.push(q('frizz_level','How would you describe your frizz?',[['mild','Mild'],['noticeable','Noticeable'],['severe','Severe and daily']]));
        out.push(q('hair_type','What is your hair type?',[['straight','Straight'],['wavy','Wavy'],['curly','Curly'],['coily','Coily']]));
        out.push(q('frizz_cause','What has damaged your hair?',[['heat','Heat styling'],['colour','Colour or bleach'],['chemical','Chemical treatments'],['sun','Sun, pool or sea'],['unsure','Not sure']],{kind:'multi',max:5}));
        out.push(q('frizz_roots','Are your roots oily, or does your hair weigh down easily?',[['no','No'],['sometimes','Sometimes'],['yes','Yes']]));
        out.push(q('frizz_breakage','Is breakage or weakness a bigger concern than frizz?',[['no','No'],['yes','Yes']]));
        if(a.frizz_breakage==='yes'){
          out.push(q('strand','How thick are your strands?',[['fine','Fine'],['medium','Medium'],['thick','Thick']]));
          out.push(q('treatments','Do you regularly use any of these?',[['heat','Heat styling'],['colour','Colouring or bleaching'],['chemical','Chemical straightening or smoothing'],['none','None']],{kind:'multi',max:4}));
        }
        out.push(q('frizz_sensitive','Would you describe your scalp as sensitive?',[['no','No'],['yes','Yes'],['unsure','Not sure']]));
      }
      if(['growth','strength','frizz'].includes(concern)){
        if(concern==='growth'&&(a.growth_applicator==='rollon'||a.growth_noticing==='parting'||a.growth_noticing==='hairline')) out.push(q('hair_rollon_pregnancy','Are you pregnant or breastfeeding? This check applies to the 25 ml roll-on.',[['no','No'],['yes','Yes'],['unsure','Prefer not to say / not sure']],{help:'The official product page includes specific guidance for this roll-on. We’ll show that guidance with your result.'}));
        out.push(q('hair_allergy','Do you have a known allergy to a hair product ingredient, fragrance, essential oil, nut or plant extract?',[['no','No known ingredient allergies'],['yes','Yes'],['unsure','Not sure']]));
        if(a.hair_allergy==='yes') out.push({key:'hair_allergy_detail',title:'Which ingredient or plant family are you allergic to?',kind:'text',required:true,placeholder:'List only what you know.'});
        out.push(q('hair_reaction','Have you ever had a serious reaction to a hair product, such as swelling, severe rash or infection?',[['no','No'],['mild','Mild irritation only'],['yes','Yes, a serious reaction']]));
        out.push(q('hair_scalp_alarm','Is your scalp itchy, red, sore, infected, blistering or showing sores?',[['no','No'],['yes','Yes'],['unsure','Not sure']]));
      }
      const checkupTriggers=list(a.growth_trigger||[]).length>0||list(a.growth_symptoms||[]).length>0;
      if(concern==='growth'&&checkupTriggers) out.push(q('ack_checkup','Hair fall can sometimes have an underlying cause. What would you like to do?', [['understand','I understand; show cautious product guidance'],['doctor','I would rather speak with a clinician first']]));
      return out;
    }
    return out;
  }

  function isSafety(s, category) {
    const a=s.answers||{};
    if(category==='health'){
      if(['under18'].includes(a.age)) return 'Supplements in this quiz are for adults. Please speak with a qualified doctor or pharmacist before starting a supplement.';
      if((a.wellness_safety||[]).some(x=>['pregnancy','medication','condition','prefer'].includes(x))) return 'Please check with a qualified doctor or pharmacist before starting a supplement. This quiz cannot assess personal suitability when a medical consideration applies or you prefer not to share.';
      if(a.allergy==='yes'||a.allergy==='unsure') return 'Please check the current product label with a pharmacist before trying a gummy because of an allergy or dietary uncertainty.';
      return '';
    }
    if(category==='bodycare'){
      if(a.skin_reaction==='yes') return 'A serious past skin reaction needs professional guidance before trying another product. Please check with a doctor or dermatologist.';
      if(a.skin_condition==='yes'||a.skin_condition==='unsure'||a.lotion_skin_status==='eczema') return 'Please speak with a doctor or dermatologist before using active body products on skin affected by eczema, psoriasis or dermatitis.';
      if(a.tone_duration==='yes') return 'Long-standing or deep patches may need a dermatologist. Please get professional guidance before choosing a product for them.';
      if((a.wash_skin_now||[]).some(x=>['broken','sunburnt','rash'].includes(x))||a.lotion_skin_status==='deep_cracks') return 'Please wait for the skin to heal and check with a doctor or dermatologist before applying a new product to broken, sunburnt, rashy or deeply cracked skin.';
      if(a.wash_actives==='yes'||a.wash_actives==='unsure') return 'Please check with your doctor before adding acid or benzoyl peroxide body products to prescription acne treatment or other strong actives.';
      if(a.wash_concern==='acne'&&a.acne_type==='deep') return 'Large, painful or deep lumps may need a dermatologist. Please seek professional guidance before trying a wash for them.';
      if(a.wash_itch==='yes'||a.wash_itch==='unsure') return 'Intense or persistent itching should be discussed with a doctor before trying a new body product.';
      if(a.salicylate_allergy==='yes'||a.salicylate_allergy==='unsure') return 'Please check with a doctor before using exfoliating products when a salicylate allergy is known or uncertain.';
      if(a.body_allergy==='yes'||a.body_allergy==='unsure') return 'Please verify the full current ingredient label with a doctor or pharmacist before choosing a product because of an allergy or uncertainty.';
      return '';
    }
    if(category==='haircare'){
      if(a.hair_age==='under18'||a.hair_age==='unsure') return 'Please speak with a qualified healthcare professional before trying a hair serum when the age requirement is uncertain or under 18.';
      if(a.ack_checkup==='doctor') return 'Based on the possible health-related triggers you selected, please speak with a qualified clinician before choosing a cosmetic serum.';
      if(a.hair_reaction==='yes') return 'A serious past reaction needs professional guidance before trying another hair product. Please speak with a doctor or dermatologist.';
      if(a.hair_scalp_alarm==='yes'||a.hair_scalp_alarm==='unsure') return 'Please see a doctor or dermatologist before using a serum on a scalp that is infected, blistering, sore or may need medical attention.';
      if(a.growth_noticing==='patchy'||a.growth_duration==='sudden'||a.growth_scalp==='alarm'||a.strength_scalp==='irritated') return 'These symptoms may need a doctor or dermatologist. Please do not rely on a cosmetic serum alone.';
      if(a.growth_treatment==='yes'||a.growth_treatment==='unsure') return 'Please check with your doctor before adding a serum to prescription hair treatment or other strong scalp products.';
      if(a.hair_allergy==='yes'||a.hair_allergy==='unsure') return 'Please verify the current full ingredient list with a doctor or pharmacist before trying a hair serum because of an allergy or uncertainty.';
      return '';
    }
    return '';
  }
  function gapCode(s) {
    const a=s.answers||{},c=s.category;
    if(c==='health') return 'unsupported_wellness_goal';
    if(c==='haircare') return a.hair_gap==='dandruff'?'dandruff_scalp_care':a.hair_gap==='greying'?'hair_greying_colour':a.hair_concern==='other'?'other_haircare_goal':'no_verified_hair_match';
    if(c==='bodycare') {const gap=a.wash_gap||a.lotion_gap;return gap==='sun'?'body_sunscreen':gap==='foot'?'foot_or_heel_care':gap==='fragrance_free'?'fragrance_free_bodycare':(a.wash_concern==='other'||a.lotion_concern==='other')?'other_bodycare_goal':'no_suitable_bodycare_product';}
    return 'no_catalogue_match';
  }
  function productMatch(catalog,id,variant='') {
    const p=productsById(catalog,id); if(!p) return null;
    const v=p.variants&&p.variants.find(x=>x.id===String(variant));
    return {id:p.id,variant:v?v.id:'',name:p.name,size:v?v.label:p.size,price:v?v.price:p.price,image:v&&v.image?v.image:p.image,slug:p.slug,category:p.category};
  }
  function personalizeReason(item,category,a){
    const parts=[];
    if(category==='health'){
      const goal=(a.goals||[]).map(x=>({bones:'bone and joint support',sleep:'winding down or sleep routine',energy:'everyday energy and nutrition',glow:'skin nourishment'}[x])).filter(Boolean);
      if(goal.length)parts.push('You selected '+goal.join(' and ')+'.');
      const followups=[...(a.bone_followup||[]),...(a.sleep_followup||[]),...(a.energy_followup||[]),...(a.glow_followup||[])];
      if(followups.length)parts.push('Your answers also included '+followups.map(x=>({dairy:'getting less calcium from dairy',sun:'spending little time outdoors',falling:'trouble falling asleep',waking:'waking at night',stress:'feeling tense at night',tired:'often feeling tired',variety:'wanting more variety in your diet',vegetarian:'a vegetarian or vegan diet',dull:'dull-looking skin',tone:'uneven tone',nourishment:'general skin nourishment'}[x]||'your selected goal')).join(' and ')+'.');
    } else if(category==='bodycare'){
      const isWash=(a.branch||'')==='wash';
      const concern=isWash?({acne:'body acne',marks:'dark marks after spots',tan:'tan or dullness',bumps:'rough bumps',dry:'dry or flaky skin'}[a.wash_concern]):({dryness:'dryness',very_dry:'very dry rough areas',bumps:'rough bumps',tone:'uneven tone or marks',muscles:'post-activity comfort'}[a.lotion_concern]);
      const skin=a[isWash?'wash_skin':'lotion_skin'];
      if(concern)parts.push('You mentioned '+concern+(skin?' and '+skin+' skin':'')+'.');
      const sensitivity=a[isWash?'wash_sensitivity':'lotion_sensitivity'];
      if(sensitivity==='sometimes'||sensitivity==='very')parts.push('You also said your skin can react to new products, so the recommendation takes that into account.');
      if(!isWash&&a.lotion_area)parts.push('You plan to use it on '+({whole:'your whole body',limbs:'your arms and legs',spot:'specific rough areas'}[a.lotion_area]||'the area you selected')+'.');
    } else if(category==='haircare'){
      const concern=({growth:'thinning or shedding',strength:'breakage or weaker strands',frizz:'frizz or rough lengths'}[a.hair_concern]);
      if(concern)parts.push('You mentioned '+concern+'.');
      if(a.hair_type)parts.push('Your hair type is '+a.hair_type+'.');
      if(a.strand)parts.push('You described your strands as '+a.strand+'.');
      const issue=({breakage:'breakage',weak:'weakness',rough:'dry roughness',fine:'fine hair'}[a.strength_issue]);
      if(issue)parts.push('You called out '+issue+' as a focus.');
      const causes=(a.frizz_cause||[]).filter(x=>x!=='unsure');
      if(causes.length)parts.push('You also selected '+causes.join(' and ')+' as contributing to the concern.');
      if(a.growth_applicator&&a.growth_applicator!=='no_pref')parts.push('The selected '+(a.growth_applicator==='rollon'?'roll-on':'dropper')+' format reflects your application preference.');
    }
    return parts.length?item.reason+' '+parts.join(' '):item.reason;
  }
  function familyId(id){return ({'hair-growth-25':'hair-growth','hair-growth-50':'hair-growth','strength-serum-50':'strength-serum','strength-serum-100':'strength-serum'}[id]||id);}
  function chooseHealth(s,catalog){
    const a=s.answers,goals=a.goals||[],out=[],cautions=[];
    const supplementText=(a.supplement_detail||'').toLowerCase();
    for(const goal of goals){
      let id='',reason='';
      if(goal==='bones'){id='calcium-gummies';reason='You selected bone and joint support; this listing is the catalogue’s calcium gummy.';
        if(/calcium|multi|multivitamin/.test(supplementText)){cautions.push('Your current supplements may overlap with Calcium Gummies. Confirm the combination with a pharmacist.');continue;}
      }
      if(goal==='sleep'){id='magnesium-gummies';reason='You selected sleep or winding down; this listing is the catalogue’s magnesium gummy.';
        if(/magnesium|sleep|sleep aid/.test(supplementText)){cautions.push('Your current supplements may overlap with Magnesium Gummies. Confirm the combination with a pharmacist.');continue;}
      }
      if(goal==='energy'){id='multivitamin-gummies';reason='You selected everyday nutrition or energy; the official listing identifies this as a multivitamin gummy.';
        if(/iron|multi|multivitamin/.test(supplementText)){cautions.push('Your current supplements may overlap with Multivitamin Gummies, including iron. Confirm the combination with a pharmacist.');continue;}
        if((a.energy_followup||[]).includes('iron_history')) cautions.push('Heavy periods or a history of low iron can have different causes. Consider a clinician check-up and blood test before starting a supplement.');
        if((a.energy_followup||[]).includes('tired')) cautions.push('Tiredness lasting weeks or months can have medical causes; a clinician check-up may help.');
      }
      if(goal==='glow'){id='glutathione-gummies';reason='You selected skin nourishment; this is the catalogue’s glutathione gummy. Evidence that oral glutathione visibly changes skin is limited, so avoid expecting dramatic results.';cautions.push('Evidence that oral glutathione visibly changes skin is limited; results are not guaranteed.');}
      if(id) out.push({id,reason});
    }
    return {candidates:out.filter(x=>productsById(catalog,x.id)),cautions};
  }
  function evaluate(s,catalog=[]){
    const a=s.answers||{},category=s.category||a.category||'',safety=isSafety(s,category);
    if(safety) return {type:'safety',category,headline:'Your wellbeing comes first.',message:'Based on your answers, we recommend speaking with a qualified healthcare professional before trying a new product for this concern.',safetyText:safety,urgentText:'If you are having trouble breathing, swelling of the tongue or throat, or feel faint after an exposure, seek emergency medical care now.',candidates:[],original:productMatch(catalog,s.productId,s.variant),cautions:[],referral:true};
    const bodyBranch=a.branch||bodyTypeFor(productsById(catalog,s.productId));
    let matched=[],cautions=[],altReason='';
    if(category==='health'){
      const m=chooseHealth(s,catalog); matched=m.candidates;cautions=m.cautions;
      if(a.goals&&a.goals.includes('other')&&a.goals.some(g=>g!=='other')) trackGap(category,'unsupported_wellness_goal');
      if(a.routine==='fast') cautions.push('Supplements work gradually and do not replace a balanced diet or medical investigation.');
      if(!matched.length&&m.cautions.length) return noMatch(s,catalog,m.cautions.join(' '),false);
    } else if(category==='bodycare'&&bodyBranch==='wash'){
      const washSkin=a.wash_skin,sensitive=a.wash_sensitivity==='sometimes'||a.wash_sensitivity==='very';
      const lotionSensitive=a.lotion_sensitivity==='sometimes'||a.lotion_sensitivity==='very';
      const caution=(t)=>cautions.push(t);
      let id='',reason='';
      if(a.wash_concern==='acne'){
        if(a.acne_type==='comedones'){
          if(washSkin==='dry'||sensitive){id='salicylic-ceramide-bodywash';reason='The catalogue positions this salicylic and ceramide wash for body acne with barrier support; your dry or reactive skin answers favor this gentler option.';caution('Patch test first and stop if irritation develops.');}
          else {id='salicylic-bodywash';reason='The catalogue positions this salicylic wash for body acne and clogged pores.';if(washSkin==='oily'||washSkin==='combo') caution('The AHA BHA wash is another exfoliating option, but may be stronger.');}
        } else if(a.acne_type==='inflamed'){
          if((washSkin==='oily'||washSkin==='combo')&&a.wash_sensitivity==='rarely'&&a.wash_actives==='no'){id='benzoyl-bodywash';reason='Your answers fit the catalogue’s benzoyl peroxide wash for red, inflamed body pimples.';caution('This wash can dry or irritate skin and may bleach towels or clothing. Patch test first.');}
          else {id='salicylic-ceramide-bodywash';reason='The catalogue’s salicylic and ceramide wash is the gentler acne option for skin that is dry or reactive.';caution('Benzoyl peroxide is not suggested for the dry or reactive skin answers you selected.');}
        } else if(a.acne_type==='marks'){id='niacinamide-lotion';reason='A body wash is not a strong fit for marks alone; the catalogue’s niacinamide lotion is intended for gradual improvement in the appearance of body marks.';caution('The official listing says this is not a spot treatment for scars or long-standing pigmentation; use daily sunscreen on exposed skin.');}
      } else if(a.wash_concern==='marks'){
        id='niacinamide-lotion';reason='A lotion is a closer fit than a wash for the dark marks you selected; the catalogue’s niacinamide lotion is positioned for gradual improvement in the appearance of body marks.';caution('The official listing says this is not a spot treatment for scars or long-standing pigmentation; use daily sunscreen on exposed skin.');
      } else if(a.wash_concern==='tan'){
        if(sensitive||washSkin==='dry'){id='niacinamide-lotion';reason='The exfoliating wash may be too strong for the dry or sensitive skin you described. The niacinamide body lotion is a gentler cross-category option for gradual tone support.';caution('Use daily sun protection on exposed skin.');}
        else if(a.wash_sensitivity==='rarely'){id='aha-bodywash';reason='The catalogue positions this exfoliating wash for tan, dullness and rough texture.';caution('Exfoliating acids can increase sun sensitivity. Use sun protection. Start 2 to 3 times a week and build up only if tolerated.');}
      } else if(a.wash_concern==='bumps'){
        if(sensitive||washSkin==='dry'){id='urea-lotion';reason='A lotion may be a more suitable option for rough bumps on dry or reactive skin than an exfoliating wash.';caution('Urea may sting on irritated skin. Patch test and use only on intact skin.');}
        else if(a.wash_sensitivity==='rarely'){id='aha-bodywash';reason='The catalogue positions this exfoliating wash for rough, bumpy texture.';caution('Start 2 to 3 times a week and build up only if tolerated. Exfoliating acids can increase sun sensitivity.');}
      } else if(a.wash_concern==='dry'){
        id='urea-lotion';reason='A wash is not the right fix for dry, flaky skin; a urea body lotion is a closer match for dryness.';
        if(a.wash_itch==='yes') caution('Persistent or intense itching should be assessed by a doctor.');
      } else if(a.wash_concern==='other'){}
      if(id) matched.push({id,reason});
      if(a.wash_concern==='acne'&&a.acne_type==='comedones'&&(washSkin==='oily'||washSkin==='combo')&&a.wash_sensitivity==='rarely') matched.push({id:'aha-bodywash',reason:'Optional added exfoliation: the catalogue also positions the AHA BHA wash for clogged pores and rough texture.'});
      if(matched.some(x=>['aha-bodywash','salicylic-ceramide-bodywash','salicylic-bodywash','benzoyl-bodywash'].includes(x.id))) caution('Patch test first and stop if irritation develops.');
      if((a.wash_skin_now||[]).some(x=>x==='shaved'||x==='waxed')) caution('Wait 24 to 48 hours after shaving or waxing before first use.');
      if(a.wash_concern==='acne'&&a.acne_type==='marks') caution('If active acne is also a concern, restart the quiz for acne-specific guidance.');
      if(a.wash_sensitivity==='very' && matched.some(x=>['aha-bodywash','salicylic-ceramide-bodywash','salicylic-bodywash','benzoyl-bodywash'].includes(x.id)) && a.wash_concern!=='acne') {matched=[];trackGap(category,'gentle_wash_gap');}
      if(a.wash_concern==='bumps'&&(sensitive||washSkin==='dry')) trackGap(category,'gentle_exfoliation_for_sensitive_skin');
      if(a.wash_concern==='tan'&&(sensitive||washSkin==='dry')) trackGap(category,'gentle_exfoliation_for_sensitive_skin');
    } else if(category==='bodycare'&&bodyBranch==='lotion'){
      const concern=a.lotion_concern, sensitive=a.lotion_sensitivity==='sometimes'||a.lotion_sensitivity==='very';
      let id='',reason='';
      if(concern==='dryness'){
        if(a.lotion_skin==='oily'&&a.after_bath==='greasy'){id='niacinamide-lotion';reason='You selected oily skin without clear post-bath tightness; a lighter niacinamide body lotion may fit better than a urea lotion.';}
        else {id='urea-lotion';reason='The catalogue positions 10% urea lotion for everyday dryness.';}
      } else if(concern==='very_dry'){
        if(sensitive){id='urea-lotion';reason='The 10% urea lotion is the more cautious choice for very dry areas when skin sometimes stings or is sensitive.';}
        else if(a.lotion_skin_status==='mild_cracks') {id='urea-20-lotion';reason='The catalogue positions 20% urea for very dry, thick, rough areas; mild cracks call for extra caution.';cautions.push('May sting or tingle. Patch test, start with a small area and avoid broken skin.');}
        else {id='urea-20-lotion';reason='The catalogue positions 20% urea lotion for very dry, thick, rough areas such as elbows, knees or heels.';cautions.push('This is the stronger urea option and may sting or tingle. Start with a small area; do not use on broken skin.');}
      } else if(concern==='bumps'){
        if(!sensitive&&a.lotion_skin==='dry'){id='urea-20-lotion';reason='The 20% urea lotion may suit rough bumps on dry skin if actives are tolerated.';cautions.push('This is the stronger urea option and may sting or tingle. Patch test and do not use on broken skin.');}
        else {id='urea-lotion';reason='The 10% urea lotion may suit small rough bumps with a more gradual approach.';}
        cautions.push('Bumps may improve gradually and may not fully disappear.');
      } else if(concern==='tone'){
        id='niacinamide-lotion';reason='The catalogue positions this body lotion for gradual improvement in the appearance of uneven tone and body marks.';cautions.push('Use daily sun protection on exposed skin. Long-standing or deep patches may need a dermatologist.');
        if(a.tone_duration==='yes'){matched=[];return noMatch(s,catalog,'Long-standing or deep patches may need a dermatologist.',false);}
      } else if(concern==='muscles'){
        id='magnesium-lotion';reason='The catalogue lists a magnesium body lotion for muscle soreness and recovery; topical magnesium evidence is limited, so any relaxation effect is uncertain.';cautions.push('Evidence for magnesium absorbed through skin is limited; this is not medical treatment.');
      } else if(concern==='other'){}
      if(id) matched.push({id,reason,variant:id==='magnesium-lotion'?(a.lotion_area==='whole'&&a.lotion_routine==='yes'?'300':'200'):(id==='urea-lotion'?'300':id==='urea-20-lotion'?'300':id==='niacinamide-lotion'?'200':'')});
      if(a.lotion_skin_status==='mild_cracks') cautions.push('A lotion may sting mildly cracked skin. Patch test and stop if irritation develops.');
      if(a.lotion_routine==='fast') cautions.push('Lotions work gradually; it may take several weeks to notice a difference.');
    }
    if(category==='haircare'){
      let id='',reason='',variant='';
      if(a.hair_concern==='growth'){
        const triggers=list(a.growth_trigger||[]),symptoms=list(a.growth_symptoms||[]);
        if(triggers.length||symptoms.length){cautions.push('Hair fall can be linked to factors such as thyroid, iron or hormone changes. A clinician check-up may help identify a cause.');}
        if(a.hair_allergy==='no'&&a.growth_scalp!=='alarm'){
          if(a.growth_applicator==='rollon'||a.growth_noticing==='parting'||a.growth_noticing==='hairline') id='hair-growth-25';
          else id='hair-growth-50';
          reason='You selected hair fall, thinning or slow growth. This is the catalogue’s Advanced Hair Growth Serum; the size and applicator are chosen to match your preference and target area, not to imply different effectiveness.';
        }
        if(a.growth_noticing==='hairline') cautions.push('A serum may have limited effect on patterned hairline loss.');
        if(a.growth_scalp==='oily') cautions.push('It may feel heavier on an oily scalp; stop if the scalp becomes oilier, itchy or flaky.');
        if(a.growth_sensitive!=='no') cautions.push('Patch test behind the ear first and review the full ingredient list before use.');
        if(a.growth_routine==='fast') cautions.push('The product page recommends consistent use over several months; results vary. If shedding continues or worsens, see a doctor.');
        if(a.growth_noticing==='slow') cautions.push('A serum cannot speed hair growth beyond an individual’s natural rate.');
      } else if(a.hair_concern==='strength'){
        if(a.strength_issue==='rough'){id='frizz-serum';reason='You selected dry, rough hair as the main issue; the catalogue’s Frizz Control serum is more directly intended for frizz and rough lengths.';}
        else {
          const treated=(a.treatments||[]).some(x=>['heat','colour','chemical'].includes(x));
          id=(['curly','coily'].includes(a.hair_type)||a.strand==='thick'||treated)?'strength-serum-100':'strength-serum-50';
          reason='You selected breakage, weakness or brittle hair; the catalogue’s Hair Strengthening Serum is the closer product purpose. Size is chosen for the hair type and usage preference, not as a more effective formula.';
        }
        if(a.strength_issue==='fine'||a.strength_scalp==='oily') cautions.push('Apply only to lengths and ends, not the scalp, if your hair is fine or roots are oily.');
        cautions.push('Serums coat and protect hair; they cannot repair damage that has already happened. New growth replaces damaged hair over time.');
        if(a.strength_sensitive!=='no') cautions.push('Patch test before use and apply to the hair lengths, not the scalp.');
      } else if(a.hair_concern==='frizz'){
        if(a.frizz_breakage==='yes'){
          const treated=(a.treatments||[]).some(x=>['heat','colour','chemical'].includes(x));
          id=(['curly','coily'].includes(a.hair_type)||a.strand==='thick'||treated)?'strength-serum-100':'strength-serum-50';
          reason='You said breakage or weakness is the bigger concern than frizz; a Hair Strengthening Serum may be a closer fit.';
          cautions.push('Serums coat and protect hair; they cannot repair damage that has already happened.');
        } else {
          id='frizz-serum';reason='You selected frizz or damaged, rough hair; this is the catalogue’s Frizz Control and Damage Repair serum.';
          cautions.push('Shake before use; this listing is a two-layer serum.');
          if(a.frizz_roots==='yes'||a.frizz_roots==='sometimes') cautions.push('Use a small amount on mid-lengths and ends only; it may weigh down oily roots or fine hair.');
          if(a.frizz_sensitive!=='no') cautions.push('Patch test first and avoid applying it to an irritated or sensitive scalp.');
        }
      } else if(a.hair_concern==='other') trackGap(category,'unsupported_scalp_or_hair_goal');
      if(id) matched.push({id,variant,reason});
    }
    const hairSensitive=category==='haircare'&&[a.growth_sensitive,a.strength_sensitive,a.frizz_sensitive].some(x=>x&&x!=='no');
    matched=matched.map(x=>({...x,reason:personalizeReason(x,category,a),showIngredients:hairSensitive,product:productMatch(catalog,x.id,x.variant)})).filter(x=>x.product);
    if(category==='bodycare'&&matched.length)cautions.push('The official listings do not provide pregnancy or breastfeeding suitability guidance for these products. If relevant, check with a qualified professional before use.');
    if(category==='haircare'&&matched.length){
      if(matched.some(x=>x.id==='hair-growth-25')&&(a.hair_rollon_pregnancy==='yes'||a.hair_rollon_pregnancy==='unsure')) cautions.push('The official 25 ml roll-on page states its pregnancy and breastfeeding guidance. Read the current product information and ask a qualified professional about your individual circumstances or allergies.');
      else if(matched.some(x=>x.id!=='hair-growth-25'))cautions.push('Pregnancy and breastfeeding suitability is not stated for this selected product on its official listing. If relevant, ask a qualified professional before use.');
    }
    if(!matched.length) return noMatch(s,catalog,cautions.join(' '));
    const original=productMatch(catalog,s.productId,s.variant);
    let type='good';
    if(s.mode==='product'&&original&&!matched.some(m=>familyId(m.id)===familyId(original.id))) type='alternative';
    const result={type,category,headline:type==='alternative'?'We think there’s a better match for you.':'This may be a good match for you.',message:type==='alternative'?'Based on your answers, another product may be more suitable for your concerns and needs.':'Based on your answers, this product may suit your needs.',candidates:matched,original,cautions,referral:false};
    if(s.mode==='product'&&original&&matched.some(m=>familyId(m.id)===familyId(original.id))) result.type='good';
    if(cautions.length) result.cautions=Array.from(new Set(cautions));
    return result;
  }
  function noMatch(s,catalog,message='',track=true){
    const a=s.answers||{}; if(track)trackGap(s.category||a.category,gapCode(s));
    return {type:'none',category:s.category||a.category,headline:'We haven’t found the right match for you yet.',message:message||'Based on your answers, none of our current products appears to be a suitable match. We’d rather be transparent than recommend something that may not work for you.',candidates:[],original:productMatch(catalog,s.productId,s.variant),cautions:[],referral:false};
  }
  function answer(s,key,value,questions){
    const current=questions||buildQuestions(s);
    const index=current.findIndex(x=>x.key===key);
    if(index>=0){for(const next of current.slice(index+1)){delete s.answers[next.key];delete s.answers[next.key+'_detail'];}}
    s.answers[key]=deepClone(value);
    return s;
  }
  function trackGap(category,reason){
    if(typeof localStorage==='undefined')return;
    const safeCategory=['health','bodycare','haircare'].includes(category)?category:'other';
    const safeReason=String(reason||'unclassified').replace(/[^a-z0-9_]/gi,'').slice(0,56)||'unclassified';
    try{const db=JSON.parse(localStorage.getItem('bw-quiz-gap-counts-v1')||'{}');const key=safeCategory+'.'+safeReason;db[key]=(Number(db[key])||0)+1;localStorage.setItem('bw-quiz-gap-counts-v1',JSON.stringify(db));}catch(_e){}
  }
  function trackReferral(category){
    if(typeof localStorage==='undefined')return;
    const safeCategory=['health','bodycare','haircare'].includes(category)?category:'other';
    try{const db=JSON.parse(localStorage.getItem('bw-quiz-referral-counts-v1')||'{}');db[safeCategory]=(Number(db[safeCategory])||0)+1;localStorage.setItem('bw-quiz-referral-counts-v1',JSON.stringify(db));}catch(_e){}
  }
  return {createState,buildQuestions,evaluate,answer,productMatch,trackGap,trackReferral};
});
