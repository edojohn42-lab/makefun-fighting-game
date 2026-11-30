import{ARENA,FIGHTERS,FIGHTER_BY_ID,LADDER,MATCH,STAGES,isLocked}from './config.js';
import{SoundBank}from './audio.js';
import{Input}from './input.js';
import{Fighter}from './fighter.js';
import{Effects,resolveAttack,spawnMoveEffects}from './combat.js';
import{createTrial,trialEvent}from './trials.js';
import{
drawStage,drawFighter,drawProjectiles,drawParticles,drawCaptions,drawScreenRuler,
drawReachBracketScreen,drawHUD,drawBanner,drawTitle,drawHowTo,drawSelect,drawPause,
drawLadderScreen,drawResults,drawTrialsList,drawTrialOverlay,setStage,
}from './render.js';
import{stageShot}from './shots.js';
const canvas=document.getElementById('game');
const ctx=canvas.getContext('2d');
const statusEl=document.getElementById('status');
const input=new Input();
const sound=new SoundBank();
const game={
screen:'title',
paused:false,
cpu:false,
cpuLevel:0,
stage:'night',
phase:'intro',
phaseT:0,
round:1,
timerFrames:MATCH.roundTime*60,
p1:null,
p2:null,
fx:new Effects(),
banner:null,
matchWinner:null,
roundWinner:null,
ladder:null,
maxBeaten:0,
roundLog:[],
stats:null,
sel:{p1:0,p2:1,focus:1,hoverFight:false,hoverLadder:false},
pat:{p1:0,p2:0},
trial:null,
trialState:null,
trialFighter:0,
trialsCleared:new Set(),
frame:0,
frozen:false,
shotName:null,
};
function freshStats(){
return{
p1:{maxCombo:0,damage:0,blocks:0,throws:0,folds:0,breaks:0},
p2:{maxCombo:0,damage:0,blocks:0,throws:0,folds:0,breaks:0},
};
}
function announce(msg){
if(statusEl)statusEl.textContent=msg;
}
function showBanner(line1,line2,color,dur=90){
game.banner={line1,line2,color:color||'#ffffff',t:0,dur};
}
function startMatch(){
const d1=FIGHTERS[game.sel.p1];
const d2=FIGHTERS[game.sel.p2];
game.p1=new Fighter(d1,1,380);
game.p2=new Fighter(d2,2,900);
game.p1.pattern=game.pat.p1;
game.p2.pattern=game.pat.p2;
game.p2.isCPU=game.cpu;
game.p2.aiLevel=game.cpuLevel||2;
game.round=1;
game.screen='fight';
game.paused=false;
game.matchWinner=null;
game.roundLog=[];
game.stats=freshStats();
game.fx=new Effects();
startRound();
sound.ensure();
sound.startMusic();
announce(`${d1.name} versus ${d2.name}. Round 1. Fight!`);
}
function startLadderMatch(){
const rung=LADDER[game.ladder.rung-1];
const d1=FIGHTERS[game.sel.p1];
const d2=FIGHTER_BY_ID[rung.foe];
game.sel.p2=FIGHTERS.indexOf(d2);
game.p1=new Fighter(d1,1,380);
game.p2=new Fighter(d2,2,900);
game.p1.pattern=game.pat.p1;
game.p2.pattern=game.pat.p2;
game.p2.isCPU=true;
game.p2.aiLevel=rung.level;
game.round=1;
game.screen='fight';
game.paused=false;
game.matchWinner=null;
game.roundLog=[];
game.stats=freshStats();
game.fx=new Effects();
startRound();
sound.ensure();
sound.startMusic();
announce(`Title ladder, rung ${game.ladder.rung} of 7. ${d1.name} versus ${d2.name}.`);
}
function startLadder(){
game.ladder={active:true,rung:1,beaten:0};
game.screen='ladder';
sound.ensure();
announce('The title ladder. Nine rungs to the paper crown.');
}
function trialOnHit(ev){
if(!game.trial||game.trial.cleared)return;
if(ev.parry){
if(ev.attacker===game.p1)trialEvent(game.trial,{type:'parry'},game.frame);
return;
}
if(ev.attacker!==game.p1||ev.blocked)return;
trialEvent(game.trial,{type:'hit',move:ev.move,projectile:!!ev.projectile,defender:ev.defender},game.frame);
}
function startTrial(typeIdx){
const def=FIGHTERS[game.trialFighter];
const dummyX=typeIdx===5?560:660;
game.p1=new Fighter(def,1,430);
game.p1.pattern=game.pat.p1;
game.p2=new Fighter(FIGHTER_BY_ID.tsuno,2,dummyX);
game.p2.isCPU=false;
game.trial=createTrial(def,typeIdx);
game.trialState={scriptT:0,clearShown:0,dummyX};
game.screen='fight';
game.paused=false;
game.phase='fight';
game.phaseT=0;
game.round=1;
game.timerFrames=MATCH.roundTime*60;
game.fx=new Effects();
game.fx.onHit=trialOnHit;
game.p1.meter=game.trial.type.meter||0;
game.p2.meter=0;
game.banner=null;
showBanner(`TRIAL T${typeIdx+1}`,game.trial.type.name,'#ffd94a',80);
sound.ensure();
announce(`Combo trial ${typeIdx+1} for ${def.name}: ${game.trial.type.name}.`);
}
function endTrial(){
game.trial=null;
game.trialState=null;
if(game.fx)game.fx.onHit=null;
game.p1=null;
game.p2=null;
game.screen='trials';
}
function resetTrialPositions(){
const{p1,p2}=game;
const ts=game.trialState;
for(const pair of[[p1,430],[p2,ts.dummyX]]){
const f=pair[0];
f.x=pair[1];
f.y=ARENA.groundY;
f.vx=0;
f.vy=0;
f.hp=f.maxHp;
f.state='idle';
f.stateT=0;
f.move=null;
f.combo=0;
f.crease=MATCH.creaseMax;
}
p1.meter=Math.max(p1.meter,game.trial.type.meter||0);
ts.scriptT=0;
game.trial.idx=0;
game.trial.cancelFrom=-99;
for(const s of game.trial.steps)s.done=false;
game.fx.projectiles=[];
}
function updateTrial(){
const{p1,p2,fx}=game;
const tr=game.trial;
const ts=game.trialState;
game.phaseT+=1;
if(fx.hitstop>0){
fx.hitstop-=1;
return;
}
const pad1=input.pad(1,p1.facing);
foldBuffers(p1,pad1,1);
const prevState=p1.state;
p1.update(pad1,p2,fxHooks);
if(p1.state==='dash'&&prevState!=='dash')trialEvent(tr,{type:'dash'},game.frame);
ts.scriptT+=1;
if(tr.type.script==='attack'&&!tr.cleared&&ts.scriptT===50&&p2.state==='idle'){
p2.startAttack(p2.def.heavy,'heavy');
}
if(ts.scriptT>170)ts.scriptT=0;
p2.update(IDLE_PAD,p1,fxHooks);
spawnMoveEffects(p1,fx);
spawnMoveEffects(p2,fx);
resolveAttack(p1,p2,fx);
resolveAttack(p2,p1,fx);
fx.updateProjectiles([p1,p2]);
fx.update();
if(!tr.cleared&&(p2.hp<50||p2.state==='ko'||p1.hp<45||p1.state==='ko'||Math.abs(p1.x-p2.x)>560)){
resetTrialPositions();
}
if(tr.cleared&&!ts.clearShown){
ts.clearShown=game.frame;
game.trialsCleared.add(`${tr.fighter.id}:${tr.typeIdx}`);
showBanner('TRIAL CLEAR!',`${tr.fighter.name} — ${tr.type.name}`,'#7dff6a',100);
sound.winJingle();
announce(`Trial clear: ${tr.fighter.name}, ${tr.type.name}.`);
}
if(tr.cleared&&game.frame-ts.clearShown>110)endTrial();
}
function startRound(){
game.p1.resetRound(380);
game.p2.resetRound(900);
game.fx.projectiles=[];
game.fx.particles=[];
game.fx.floaters=[];
game.timerFrames=MATCH.roundTime*60;
game.phase='intro';
game.phaseT=0;
game._prevHp={p1:game.p1.maxHp,p2:game.p2.maxHp};
showBanner(`ROUND ${game.round}`,`${game.p1.def.name} vs ${game.p2.def.name}`,'#ffffff',110);
sound.roundCall();
}
function endRound(winner,reason){
const loser=winner===game.p1?game.p2:game.p1;
game.roundWinner=winner;
game.roundLog.push({
winnerSide:winner.side,
ko:reason==='ko',
hpPct:Math.round(100*winner.hp/winner.maxHp),
timeLeft:Math.max(0,Math.ceil(game.timerFrames/60)),
});
winner.roundsWon+=1;
winner.state='win';
winner.stateT=0;
loser.state='ko';
loser.stateT=0;
loser.hp=Math.max(0,loser.hp);
game.phase='roundEnd';
game.phaseT=0;
game.fx.flash=10;
game.fx.addShake(10);
game.fx.hitstop=11;
game.fx.slowmo=26;
showBanner(reason==='time'?'TIME UP!':'K.O.!',`${winner.def.name} takes round ${game.round}`,winner.def.color,150);
sound.ko();
announce(`${winner.def.name} wins round ${game.round}.`);
}
function endMatch(){
game.matchWinner=game.p1.roundsWon>game.p2.roundsWon?game.p1:game.p2;
game.phaseT=0;
sound.stopMusic();
sound.winJingle();
announce(`${game.matchWinner.def.name} wins the match ${game.p1.roundsWon} to ${game.p2.roundsWon}.`);
if(game.ladder&&game.ladder.active&&game.matchWinner===game.p1&&game.ladder.rung<9){
game.ladder.beaten=game.ladder.rung;
game.maxBeaten=Math.max(game.maxBeaten,game.ladder.beaten);
game.ladder.rung+=1;
game.screen='ladder';
return;
}
if(game.ladder&&game.ladder.active&&game.matchWinner===game.p1){
game.ladder.beaten=9;
}
if(game.ladder)game.maxBeaten=Math.max(game.maxBeaten,game.ladder.beaten);
game.screen='matchend';
}
function quitToMenu(){
game.screen='title';
game.paused=false;
game.p1=null;
game.p2=null;
game.matchWinner=null;
game.ladder=null;
game.trial=null;
game.trialState=null;
sound.stopMusic();
}
function updateFight(){
const{p1,p2,fx}=game;
game.phaseT+=1;
if(fx.slowmo>0){
fx.slowmo-=1;
if(game.frame%2===0)return;
}
if(fx.hitstop>0){
fx.hitstop-=1;
return;
}
if(game.phase==='intro'){
if(game.phaseT===62){
showBanner('FIGHT!','','#ffd94a',45);
sound.fightCall();
}
if(game.phaseT>=105){
game.phase='fight';
game.phaseT=0;
game.banner=null;
}
p1.update({left:false,right:false,up:false,down:false,toward:false,away:false,block:false,crouch:false,light:false,heavy:false,special:false,super:false,jumpPressed:false,dash:0},p2,fxHooks);
p2.update({left:false,right:false,up:false,down:false,toward:false,away:false,block:false,crouch:false,light:false,heavy:false,special:false,super:false,jumpPressed:false,dash:0},p1,fxHooks);
fx.update();
return;
}
if(game.phase==='roundEnd'){
fx.update();
p1.update(IDLE_PAD,p2,fxHooks);
p2.update(IDLE_PAD,p1,fxHooks);
if(game.phaseT>=170){
if(p1.roundsWon>=MATCH.roundsToWin||p2.roundsWon>=MATCH.roundsToWin)endMatch();
else{
game.round+=1;
startRound();
}
}
return;
}
game.timerFrames-=1;
if(game.timerFrames>0&&game.timerFrames%60===0){
const secsLeft=game.timerFrames/60;
if(secsLeft<=10)sound.countdownTick(secsLeft<=3);
}
const pad1=input.pad(1,p1.facing);
const pad2=p2.isCPU?p2.aiPad(p1,game.frame):input.pad(2,p2.facing);
foldBuffers(p1,pad1,1);
foldBuffers(p2,pad2,2);
p1.update(pad1,p2,fxHooks);
p2.update(pad2,p1,fxHooks);
spawnMoveEffects(p1,fx);
spawnMoveEffects(p2,fx);
const hit1=resolveAttack(p1,p2,fx);
const hit2=resolveAttack(p2,p1,fx);
for(const hit of[hit1,hit2]){
if(!hit)continue;
if(hit.parry)sound.parry();
else if(hit.blocked)sound.blockHit();
else if(hit.move.damage>=10)sound.heavyHit();
else sound.lightHit();
if(hit.creaseBreak)sound.creaseBreak();
if(game.stats){
const atkKey=hit.attacker===p1?'p1':'p2';
const defKey=hit.attacker===p1?'p2':'p1';
if(hit.blocked)game.stats[defKey].blocks+=1;
if(hit.move.kind==='throw'&&!hit.parry)game.stats[atkKey].throws+=1;
if(hit.creaseBreak)game.stats[atkKey].breaks+=1;
}
}
for(const f of[p1,p2]){
if(f.state==='attack'&&f.move&&!f.move.whooshed
&&f.stateT>=f.move.def.startup+f.move.def.active&&f.move.hitsLanded===0){
f.move.whooshed=true;
sound.whoosh();
}
}
fx.updateProjectiles([p1,p2]);
fx.update();
if(game.stats&&game._prevHp){
game.stats.p1.damage+=Math.max(0,game._prevHp.p2-p2.hp);
game.stats.p2.damage+=Math.max(0,game._prevHp.p1-p1.hp);
game.stats.p1.maxCombo=Math.max(game.stats.p1.maxCombo,p1.combo);
game.stats.p2.maxCombo=Math.max(game.stats.p2.maxCombo,p2.combo);
}
game._prevHp={p1:p1.hp,p2:p2.hp};
for(const f of[p1,p2]){
if(f._ghost===undefined)f._ghost=f.hp;
f._ghost+=(f.hp-f._ghost)*0.06;
if(Math.abs(f._ghost-f.hp)<0.5)f._ghost=f.hp;
}
if(p1.hp<=0&&p2.hp<=0){
game.round+=1;
startRound();
}
else if(p1.hp<=0)endRound(p2,'ko');
else if(p2.hp<=0)endRound(p1,'ko');
else if(game.timerFrames<=0){
if(p1.hp===p2.hp){
game.round+=1;
startRound();
}else{
endRound(p1.hp>p2.hp?p1:p2,'time');
}
}
}
function foldBuffers(f,pad,player){
if(f.busy)return;
if(!pad.light&&input.buffered(player,'light'))pad.light=true;
if(!pad.heavy&&input.buffered(player,'heavy'))pad.heavy=true;
if(!pad.special&&input.buffered(player,'special'))pad.special=true;
if(!pad.super&&input.buffered(player,'super'))pad.super=true;
}
const IDLE_PAD={
left:false,right:false,up:false,down:false,toward:false,away:false,
block:false,crouch:false,light:false,heavy:false,special:false,
super:false,jumpPressed:false,dash:0,
};
const fxHooks={
onJump(f){sound.jump();},
onDash(f){sound.dash();game.fx.dust(f.x,ARENA.groundY,5);},
onLand(f){game.fx.dust(f.x,ARENA.groundY,8);game.fx.addShake(2);},
onSpecial(f){sound.special();},
onSuper(f){
sound.super();
game.fx.flash=6;
if(game.stats)game.stats[f===game.p1?'p1':'p2'].folds+=1;
},
onAttackActive(f){game.fx.markReach(f,f.move.def);},
};
function pointIn(mx,my,r){
return mx>=r.x&&mx<=r.x+r.w&&my>=r.y&&my<=r.y+r.h;
}
function updateMenus(){
const{mouse}=input;
const clicked=input.consumeClick();
const enter=input.wasPressed('Enter');
if(input.wasPressed('m')){
const muted=sound.toggleMute();
announce(muted?'Sound muted.':'Sound on.');
}
if(input.pressed.size>0||clicked)sound.ensure();
if(game.screen==='title'){
const startR={x:490,y:404,w:300,h:54};
const ladderR={x:490,y:466,w:300,h:50};
const trialsR={x:490,y:524,w:300,h:50};
const howR={x:490,y:582,w:300,h:46};
game._hoverTitle={
start:pointIn(mouse.x,mouse.y,startR),
ladder:pointIn(mouse.x,mouse.y,ladderR),
trials:pointIn(mouse.x,mouse.y,trialsR),
how:pointIn(mouse.x,mouse.y,howR),
trialsSub:`cleared ${game.trialsCleared.size} / 60 · 6 per fighter`,
};
if((clicked&&game._hoverTitle.start)||enter){
sound.uiPick();
game.screen='select';
}else if(clicked&&game._hoverTitle.ladder){
sound.uiPick();
game.screen='select';
game._ladderIntent=true;
}else if(clicked&&game._hoverTitle.trials){
sound.uiPick();
game.screen='trials';
}else if(clicked&&game._hoverTitle.how){
sound.uiPick();
game.screen='howto';
}
}else if(game.screen==='trials'){
{let g=0;while(isLocked(FIGHTERS[game.trialFighter].id,game.maxBeaten)&&g++<12)game.trialFighter=(game.trialFighter+1)%FIGHTERS.length;}
if(input.wasPressed('a')||input.wasPressed('ArrowLeft')){game.trialFighter=(game.trialFighter+FIGHTERS.length-1)%FIGHTERS.length;sound.uiMove();}
if(input.wasPressed('d')||input.wasPressed('ArrowRight')){game.trialFighter=(game.trialFighter+1)%FIGHTERS.length;sound.uiMove();}
if(clicked){
if(pointIn(mouse.x,mouse.y,{x:330,y:100,w:52,h:44})){game.trialFighter=(game.trialFighter+FIGHTERS.length-1)%FIGHTERS.length;sound.uiMove();}
if(pointIn(mouse.x,mouse.y,{x:898,y:100,w:52,h:44})){game.trialFighter=(game.trialFighter+1)%FIGHTERS.length;sound.uiMove();}
for(let i=0;i<6;i+=1){
if(pointIn(mouse.x,mouse.y,{x:340,y:196+i*62,w:600,h:52})){
sound.uiPick();
startTrial(i);
break;
}
}
}
if(input.wasPressed('Escape')){sound.uiPick();game.screen='title';}
}else if(game.screen==='howto'){
const backR={x:490,y:640,w:300,h:48};
game._hoverBack=pointIn(mouse.x,mouse.y,backR);
if((clicked&&game._hoverBack)||input.wasPressed('Escape')){
sound.uiPick();
game.screen='title';
}
}else if(game.screen==='select'){
for(let i=0;i<FIGHTERS.length;i+=1){
const cell={x:12+(i%6)*52,y:56+404+Math.floor(i/6)*32,w:48,h:28};
const lk=isLocked(FIGHTERS[i].id,game.maxBeaten);
if(clicked&&pointIn(mouse.x,mouse.y,{...cell,x:20+cell.x})){
if(lk)announce(`${FIGHTERS[i].name} is locked — clear title ladder rung ${FIGHTERS[i].id==='moriko'?5:8} to unlock.`);
else{game.sel.p1=i;game.sel.focus=1;sound.uiMove();}
}
if(clicked&&pointIn(mouse.x,mouse.y,{...cell,x:920+cell.x})){
if(lk)announce(`${FIGHTERS[i].name} is locked — clear title ladder rung ${FIGHTERS[i].id==='moriko'?5:8} to unlock.`);
else{game.sel.p2=i;game.sel.focus=2;sound.uiMove();}
}
}
if(input.wasPressed('a')){game.sel.p1=(game.sel.p1+FIGHTERS.length-1)%FIGHTERS.length;game.sel.focus=1;sound.uiMove();}
if(input.wasPressed('d')){game.sel.p1=(game.sel.p1+1)%FIGHTERS.length;game.sel.focus=1;sound.uiMove();}
if(input.wasPressed('ArrowLeft')){game.sel.p2=(game.sel.p2+FIGHTERS.length-1)%FIGHTERS.length;game.sel.focus=2;sound.uiMove();}
if(input.wasPressed('ArrowRight')){game.sel.p2=(game.sel.p2+1)%FIGHTERS.length;game.sel.focus=2;sound.uiMove();}
if(input.wasPressed('w')){game.pat.p1=(game.pat.p1+4)%5;game.sel.focus=1;sound.uiMove();}
if(input.wasPressed('s')){game.pat.p1=(game.pat.p1+1)%5;game.sel.focus=1;sound.uiMove();}
if(input.wasPressed('ArrowUp')){game.pat.p2=(game.pat.p2+4)%5;game.sel.focus=2;sound.uiMove();}
if(input.wasPressed('ArrowDown')){game.pat.p2=(game.pat.p2+1)%5;game.sel.focus=2;sound.uiMove();}
for(const sk of['p1','p2']){let g=0;while(isLocked(FIGHTERS[game.sel[sk]].id,game.maxBeaten)&&g++<12)game.sel[sk]=(game.sel[sk]+1)%FIGHTERS.length;}
if(input.wasPressed('c')){
game.cpuLevel=(game.cpuLevel+1)%4;
game.cpu=game.cpuLevel>0;
sound.uiPick();
}
if(input.wasPressed('t')){
const ids=STAGES.map((s)=>s.id);
game.stage=ids[(ids.indexOf(game.stage)+1)%ids.length];
sound.uiPick();
}
if(clicked){
for(let i=0;i<STAGES.length;i+=1){
if(pointIn(mouse.x,mouse.y,{x:16+i*180,y:540,w:168,h:46})){
game.stage=STAGES[i].id;
sound.uiPick();
}
}
}
if(input.wasPressed('Escape')){game.screen='title';game._ladderIntent=false;}
const fightR={x:376,y:624,w:250,h:48};
const ladderR={x:654,y:624,w:250,h:48};
game.sel.hoverFight=pointIn(mouse.x,mouse.y,fightR);
game.sel.hoverLadder=pointIn(mouse.x,mouse.y,ladderR);
if((clicked&&game.sel.hoverFight)||(enter&&!game._ladderIntent)){
sound.uiPick();
startMatch();
}else if((clicked&&game.sel.hoverLadder)||(enter&&game._ladderIntent)||input.wasPressed('l')){
sound.uiPick();
game._ladderIntent=false;
startLadder();
}
}else if(game.screen==='ladder'){
const nextR={x:490,y:540,w:300,h:54};
game._hoverNext=pointIn(mouse.x,mouse.y,nextR);
if((clicked&&game._hoverNext)||enter){
sound.uiPick();
startLadderMatch();
}
if(input.wasPressed('Escape')){
game.ladder=null;
game.screen='select';
}
}else if(game.screen==='fight'){
if(game.trial){
if(input.wasPressed('Escape')){
sound.uiPick();
endTrial();
}
}else if(input.wasPressed('Escape')||input.wasPressed('p')){
game.paused=!game.paused;
sound.uiPick();
}
if(game.paused&&!game.trial){
const resR={x:490,y:330,w:300,h:56};
const quitR={x:490,y:400,w:300,h:56};
game._hoverResume=pointIn(mouse.x,mouse.y,resR);
game._hoverQuit=pointIn(mouse.x,mouse.y,quitR);
if((clicked&&game._hoverResume)||input.wasPressed('Enter'))game.paused=false;
if(clicked&&game._hoverQuit)quitToMenu();
}
}else if(game.screen==='matchend'){
const remR={x:180,y:596,w:260,h:54};
const newR={x:510,y:596,w:260,h:54};
const menR={x:840,y:596,w:260,h:54};
game._hoverResults={
rematch:pointIn(mouse.x,mouse.y,remR),
newFighters:pointIn(mouse.x,mouse.y,newR),
menu:pointIn(mouse.x,mouse.y,menR),
};
if((clicked&&game._hoverResults.rematch)||enter){
sound.uiPick();
if(game.ladder&&game.ladder.active){
if(game.ladder.beaten>=9){game.ladder.rung=1;game.ladder.beaten=0;}
startLadderMatch();
}else{
game.p1.fullReset(380);
game.p2.fullReset(900);
game.round=1;
game.roundLog=[];
game.stats=freshStats();
game.screen='fight';
startRound();
sound.startMusic();
}
}
if(clicked&&game._hoverResults.newFighters){
sound.uiPick();
game.ladder=null;
game.screen='select';
sound.stopMusic();
}
if(clicked&&game._hoverResults.menu){
sound.uiPick();
quitToMenu();
}
}
}
const CAM_GROUND_Y=532;
const cam={x:640,s:1};
function render(){
const t=game.frame;
setStage(game.stage);
const camOn=(game.screen==='fight'||game.screen==='matchend')&&game.p1&&game.p2;
let camX=640;
let camS=1;
if(camOn){
const midX=(game.p1.x+game.p2.x)/2;
const dist=Math.abs(game.p2.x-game.p1.x);
const ts=Math.max(1,Math.min(1.78,ARENA.width/(dist+520)));
const hw=ARENA.width/2/ts;
const tx=Math.max(hw,Math.min(ARENA.width-hw,midX));
if(game.frozen){
cam.x=tx;
cam.s=ts;
}else{
cam.x+=(tx-cam.x)*0.14;
cam.s+=(ts-cam.s)*0.14;
}
camX=cam.x;
camS=cam.s;
}
ctx.save();
if(game.fx.slowmo>0&&game.p1&&game.p2&&(game.screen==='fight'||game.screen==='matchend')){
const zoom=1+0.035*(game.fx.slowmo/26);
const cx=(game.p1.x+game.p2.x)/2;
const cy=360;
ctx.translate(cx,cy);
ctx.scale(zoom,zoom);
ctx.translate(-cx,-cy);
}
if(game.fx.shake>0){
ctx.translate((Math.random()-0.5)*game.fx.shake,(Math.random()-0.5)*game.fx.shake);
}
if(camOn){
ctx.translate(ARENA.width/2,CAM_GROUND_Y);
ctx.scale(camS,camS);
ctx.translate(-camX,-ARENA.groundY);
}
drawStage(ctx,t,game.screen!=='fight');
if(game.screen==='title'){
drawTitle(ctx,t,game._hoverTitle||{});
}else if(game.screen==='howto'){
drawHowTo(ctx,game._hoverBack);
}else if(game.screen==='select'){
drawSelect(ctx,game,t,game.sel);
}else if(game.screen==='ladder'){
drawLadderScreen(ctx,game,t,game._hoverNext);
}else if(game.screen==='trials'){
drawTrialsList(ctx,game,t);
}else if(game.screen==='fight'||game.screen==='matchend'){
if(game.p1&&game.p2){
if(game.screen==='matchend')drawReachBracketScreen(ctx,game.fx,null,ARENA.groundY);
drawFighter(ctx,game.p2,t);
drawFighter(ctx,game.p1,t);
drawProjectiles(ctx,game.fx,t);
drawParticles(ctx,game.fx);
if(game.screen==='matchend')drawCaptions(ctx,game.fx,ARENA.groundY);
}
}
ctx.restore();
if(game.screen==='fight'&&game.p1&&game.p2){
const groundScreenY=CAM_GROUND_Y;
const mapX=(wx)=>ARENA.width/2+(wx-camX)*camS;
drawScreenRuler(ctx,groundScreenY);
drawReachBracketScreen(ctx,game.fx,mapX,groundScreenY);
drawCaptions(ctx,game.fx,groundScreenY);
drawHUD(ctx,{p1:game.p1,p2:game.p2,round:game.round,timer:game.timerFrames/60,ladder:game.ladder},t);
if(game.trial)drawTrialOverlay(ctx,game,t);
if(game.banner)drawBanner(ctx,game.banner.line1,game.banner.line2,game.banner.color);
if(game.paused)drawPause(ctx,game._hoverResume,game._hoverQuit);
}
if(game.screen==='matchend'&&game.p1&&game.p2){
drawResults(ctx,game,t,game._hoverResults||{});
}
if(game.fx.flash>0){
ctx.fillStyle=`rgba(255,255,255,${Math.min(0.5,game.fx.flash/14)})`;
ctx.fillRect(0,0,ARENA.width,ARENA.height);
game.fx.flash-=1;
}
}
function frame(){
game.frame+=1;
if(game.banner){
game.banner.t+=1;
if(game.banner.t>=game.banner.dur)game.banner=null;
}
if(!game.frozen){
updateMenus();
if(game.screen==='fight'&&!game.paused){
if(game.trial)updateTrial();
else updateFight();
}
}
render();
input.endFrame();
requestAnimationFrame(frame);
}
const params=new URLSearchParams(window.location.search);
const shot=params.get('shot');
if(shot){
game.shotName=shot;
stageShot(game,shot,{startMatch,startRound,endRound,showBanner,Fighter,FIGHTERS,sound,setStage,freshStats});
game.frozen=true;
}
requestAnimationFrame(frame);
