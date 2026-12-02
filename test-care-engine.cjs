const assert=require('node:assert/strict');
class Storage{constructor(){this.data=new Map()}getItem(k){return this.data.get(k)||null}setItem(k,v){this.data.set(k,String(v))}removeItem(k){this.data.delete(k)}}
global.localStorage=new Storage();global.sessionStorage=new Storage();
global.BWProducts=[{id:'one',name:'Demo One',size:'30 ml',price:100},{id:'two',name:'Demo Two',size:'60 ml',price:200}];
const C=require('./care-engine.js');
assert.equal(C.addCalendarDays('2026-12-05',15),'2026-12-20');
assert.equal(C.addCalendarDays('2026-12-25',15),'2027-01-09','calendar addition crosses year boundary');
assert.equal(C.addCalendarDays('2028-02-20',15),'2028-03-06','calendar addition handles leap year');
assert.equal(C.addCalendarMonths('2026-01-31',1),'2026-02-28','month scheduling clamps to the last calendar day');

const declined=C.createOrder([{id:'one',qty:1}],false);
assert.equal(declined.consentStatus,'declined');assert.equal(declined.followUp,null,'declined consent creates no follow-up record');
const opted=C.createOrder([{id:'one',variant:'',qty:2},{id:'two',variant:'',qty:1}],true);
assert.equal(opted.followUp.followUpStatus,'awaiting_delivery');assert.equal(opted.scheduledFollowUpDate,'');
const delivered=C.markDelivered(opted.id,'2026-12-05');
assert.equal(delivered.scheduledFollowUpDate,'2026-12-20');assert.equal(delivered.followUp.followUpStatus,'scheduled');
const ready=C.simulateDue(opted.id);assert.equal(ready.followUpStatus,'ready');
const extended=C.completeConversation(opted.id,true);assert.equal(extended.followUpStatus,'scheduled');assert.equal(extended.followUp.rescheduleCount,1);
const monthFollow=C.chooseNextFollowUp(opted.id,'1month');assert.equal(monthFollow.followUpStatus,'scheduled');assert.equal(monthFollow.followUp.customerPreference,'1month');assert.equal(monthFollow.scheduledFollowUpDate,C.addCalendarMonths(C.dateOnly(new Date()),1));
const noFurther=C.chooseNextFollowUp(opted.id,'none');assert.equal(noFurther.followUpStatus,'no_further_follow_up');assert.equal(noFurther.scheduledFollowUpDate,'');
const withdrawn=C.withdrawConsent(opted.id);assert.equal(withdrawn.consentStatus,'withdrawn');assert.equal(withdrawn.followUpStatus,'cancelled');
assert.equal(C.simulateDue(opted.id),null,'withdrawn consent cannot be simulated as due');

const afterWithdrawDelivery=C.markDelivered(opted.id,'2026-12-06');
assert.equal(afterWithdrawDelivery.followUpStatus,'cancelled','delivery confirmation cannot revive withdrawn consent');

const caseRecord=C.createCase({orderId:declined.id,productId:'one',issueCategory:'Reported allergic reaction',priority:'Elevated',safetyGuidanceDisplayed:true});
assert.ok(caseRecord.id.startsWith('CASE-'));assert.equal(caseRecord.assignedTo,'Unassigned');assert.equal(caseRecord.status,'New');
assert.ok(caseRecord.timeline.some(x=>x.event.includes('safety guidance displayed')));
assert.ok(!('answer' in caseRecord)&&!('phone' in caseRecord)&&!('customerName' in caseRecord));
const assigned=C.updateCase(caseRecord.id,{assignedTo:'Demo Customer Care Queue'},'Case assigned to Demo Customer Care Queue');
assert.equal(assigned.status,'New','case creation and assignment do not claim customer contact or resolution');
assert.equal(assigned.followUpStatus,'Not started');
const urgent=C.createCase({orderId:declined.id,productId:'one',source:'Post-Purchase WhatsApp Follow-Up',issueCategory:'Reported Adverse Reaction',priority:'Urgent — Human Review Required',status:'Awaiting Human Review',safetyGuidanceDisplayed:true});
assert.equal(urgent.status,'Awaiting Human Review');assert.equal(urgent.priority,'Urgent — Human Review Required');assert.equal(urgent.assignedTo,'Unassigned');assert.equal(urgent.issueCategory,'Reported Adverse Reaction');
const metrics=C.metrics();assert.ok(metrics.care.followUpOptIns>=1);assert.ok(metrics.safety===undefined||metrics.safety.adverseExperiencesReported===undefined,'adverse events stay separate unless explicitly counted');
process.stdout.write('PASS optional follow-up, delivery-based date math, rescheduling and consent withdrawal\n');
process.stdout.write('PASS synthetic cases remain open until an explicit status update\n');
