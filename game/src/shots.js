import{Effects}from './combat.js';
function baseFight(game,helpers,i1,i2,x1,x2){
const{Fighter,FIGHTERS}=helpers;
game.p1=new Fighter(FIGHTERS[i1],1,x1);
game.p2=new Fighter(FIGHTERS[i2],2,x2);
game.fx=new Effects();
game.screen='fight';
game.phase='fight';
game.phaseT=10;
game.stage='night';
game.p1.facing=1;
game.p2.facing=-1;
}
function whiteSparks(fx,hx,hy,n){
for(let i=0;i<n;i+=1){
const a=Math.random()*Math.PI*2;
const s=2+Math.random()*5;
fx.particles.push({
kind:'spark',x:hx,y:hy,
vx:Math.cos(a)*s,vy:Math.sin(a)*s-1.5,
life:22,max:26,size:6+Math.random()*3.5,color:'#ffffff',
});
}
}
function stageFight(game,helpers){
baseFight(game,helpers,5,7,450,730);
const{p1,p2,fx}=game;
game.stage='piano';
game.round=2;
game.timerFrames=Math.round(72.4*60);
p1.roundsWon=1;
p2.roundsWon=0;
p1.hp=p1.maxHp;
p2.hp=80;
p1._ghost=p1.maxHp;
p2._ghost=86;
p1.meter=100;
p2.meter=40;
p1.pattern=3;
p1.crease=55;
p1.state='block';
p1.stateT=2;
p1.parryT=2;
p2.move={def:p2.def.heavy,kind:'heavy',hitsLanded:0,lastHitFrame:0};
p2.state='attack';
p2.stateT=p2.def.heavy.startup+1;
p2.flashT=0;
// contact point sits in the open gap between the two bodies, where Kani's
// extended claw lands (p2.x-121) just past the fan's front blade (p1.x+102):
// the hero burst explodes there instead of on top of the blocker
const hx=p1.x+150;
const hy=p1.y-p1.height*0.62;
fx.burst(hx,hy,'#ffffff',true);
fx.ring(hx,hy,'#ffffff');
whiteSparks(fx,hx,hy,7);
fx.floater(p2.x+95,p1.y-p1.height-44,'CRISP BLOCK!','#ffffff',true);
fx.floater(p1.x,p1.y-p1.height-44,'PARRY!','#ffd94a',true);
fx.floater(p2.x,p2.y-p2.height-18,'6','#ffd94a',true);
fx.caption(p1.x+120,p1.y-p1.height-70,p2.def.heavy,p2.def.accent,p2.def.heavy.damage);
fx.markReach(p2,p2.def.heavy);
for(let i=0;i<7;i+=1)fx.update();
fx.addShake(4);
}
function stageSelect(game,helpers){
game.screen='select';
game.sel.p1=5;
game.sel.p2=7;
game.sel.focus=1;
game.pat.p1=3;
game.pat.p2=1;
game.cpu=true;
game.cpuLevel=3;
game.stage='night';
}
function stageCombo(game,helpers){
baseFight(game,helpers,1,9,500,665);
const{p1,p2,fx}=game;
game.stage='shelf';
game.ladder={active:true,rung:5,beaten:4};
game.round=2;
game.timerFrames=Math.round(58.2*60);
p1.roundsWon=1;
p2.roundsWon=1;
p1.hp=88;
p2.hp=57;
p1._ghost=88;
p2._ghost=96;
p1.meter=100;
p2.meter=30;
p2.crease=30;
p1.combo=5;
p1.comboTimer=70;
p1.move={def:p1.def.heavy,kind:'heavy',hitsLanded:1,lastHitFrame:p1.def.heavy.startup};
p1.state='attack';
p1.stateT=p1.def.heavy.startup+1;
p2.move={def:p2.def.heavy,kind:'heavy',hitsLanded:0,lastHitFrame:0};
p2.state='attack';
p2.stateT=3;
p2.flashT=6;
const hx=p2.x-p2.width/2-6;
const hy=p2.y-p2.height*0.62;
fx.burst(hx,hy,p1.def.accent,true);
whiteSparks(fx,hx,hy,6);
fx.floater(400,475,'5 HIT COMBO','#ffd94a',true);
fx.floater(400,545,'TOTAL DMG 52','#ffffff',true);
fx.floater(p2.x+30,p2.y-p2.height-10,`${p1.def.heavy.damage}`,p1.def.accent,true);
fx.floater(p2.x+82,p2.y-p2.height+42,'PUNISH!','#ff5a3c',true);
fx.caption(p2.x+16,p2.y-p2.height-70,p1.def.heavy,p1.def.accent,p1.def.heavy.damage);
fx.markReach(p1,p1.def.heavy);
for(let i=0;i<7;i+=1)fx.update();
fx.addShake(5);
}
function stageResults(game,helpers){
const{freshStats}=helpers;
baseFight(game,helpers,0,1,470,760);
const{p1,p2}=game;
game.screen='matchend';
game.ladder={active:true,rung:5,beaten:4};
game.round=3;
game.timerFrames=Math.round(41*60);
p1.roundsWon=2;
p2.roundsWon=1;
p1.hp=38;
p1._ghost=38;
p1.meter=64;
p1.state='win';
p2.hp=0;
p2._ghost=6;
p2.state='ko';
game.matchWinner=p1;
game.roundLog=[
{winnerSide:1,ko:true,hpPct:82,timeLeft:0},
{winnerSide:2,ko:false,hpPct:35,timeLeft:12},
{winnerSide:1,ko:true,hpPct:64,timeLeft:0},
];
game.stats=freshStats();
game.stats.p1={maxCombo:7,damage:204,blocks:9,throws:2,folds:2,breaks:1};
game.stats.p2={maxCombo:4,damage:154,blocks:12,throws:1,folds:0,breaks:1};
}
export function stageShot(game,name,helpers){
if(name==='fight')stageFight(game,helpers);
else if(name==='select')stageSelect(game,helpers);
else if(name==='combo')stageCombo(game,helpers);
else if(name==='results')stageResults(game,helpers);
else{
game.screen='title';
}
if(helpers.setStage)helpers.setStage(game.stage||'night');
}
