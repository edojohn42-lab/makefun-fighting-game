import{TRIAL_TYPES}from './config.js';
export function stepLabel(fighter,step){
if(step==='launcher')return 'LAUNCHER (LAUNCH HIT)';
if(step==='dash')return 'DASH';
if(step==='parry')return 'FAN PARRY';
if(step==='special')return fighter.special.name.toUpperCase();
if(step==='super')return fighter.super.name.toUpperCase();
const m=fighter[step];
return m?m.name.toUpperCase():step.toUpperCase();
}
export function slotOf(fighter,moveDef,projectile){
if(!moveDef)return null;
if(projectile){
for(const k of['special','special2','super','unique']){
if(fighter[k]&&fighter[k].id===moveDef.kind)return k;
}
return null;
}
for(const k of['light','heavy','low','airLight','airHeavy','dashAttack','special','special2','throwMove','super','unique']){
if(fighter[k]===moveDef)return k;
}
return null;
}
export function createTrial(fighterDef,typeIdx){
const type=TRIAL_TYPES[typeIdx];
return{
fighter:fighterDef,type,typeIdx,
steps:type.steps.map((s)=>({key:s,done:false})),
idx:0,cleared:false,clearT:0,cancelFrom:-99,
};
}
export function trialEvent(trial,ev,frame){
if(!trial||trial.cleared)return false;
const want=trial.steps[trial.idx];
if(!want)return false;
let ok=false;
if(want.key==='parry')ok=ev.type==='parry';
else if(want.key==='dash')ok=ev.type==='dash';
else if(ev.type==='hit'){
const slot=slotOf(trial.fighter,ev.move,ev.projectile);
if(want.key==='launcher')ok=!!ev.move&&(ev.move.launch||0)<0&&(!ev.defender.grounded||ev.defender.vy<0);
else if(want.key==='special')ok=slot==='special'||slot==='special2'||slot==='unique';
else if(want.key==='super')ok=slot==='super';
else ok=slot===want.key;
if(ok&&trial.type.cancel!=null&&want.key==='special'){
ok=trial.cancelFrom>=0&&frame-trial.cancelFrom<=trial.type.cancel;
}
if(ok&&slot==='light')trial.cancelFrom=frame;
}
if(!ok)return false;
want.done=true;
trial.idx+=1;
if(trial.idx>=trial.steps.length){trial.cleared=true;trial.clearT=frame;}
return true;
}
