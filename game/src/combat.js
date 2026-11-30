import{ARENA,MATCH}from './config.js';
const GOLD='#ffd94a';const W='#ffffff';
export function boxesOverlap(a,b){
return a.x<b.x+b.w&&a.x+a.w>b.x&&a.y<b.y+b.h&&a.y+a.h>b.y;
}
export class Effects{
constructor(){
this.particles=[];
this.projectiles=[];
this.floaters=[];
this.captions=[];
this.reachMark=null;
this.onHit=null;
this.shake=0;
this.hitstop=0;
this.flash=0;
this.slowmo=0;
}
addShake(n){this.shake=Math.max(this.shake,n);}
spark(x,y,color,n=14,speed=7){
for(let i=0;i<n;i+=1){
const a=Math.random()*Math.PI*2;
const s=(0.3+Math.random()*0.7)*speed;
this.particles.push({
kind:'spark',x,y,
vx:Math.cos(a)*s,vy:Math.sin(a)*s-1.5,
life:14+Math.random()*12,max:26,size:2+Math.random()*3.5,
color:Math.random()<0.35?W:color,
});
}
}
ring(x,y,color){
this.particles.push({kind:'ring',x,y,life:18,max:18,size:6,color});
}
burst(x,y,color,big=false){
const n=big?16:10;
for(let i=0;i<n;i+=1){
const a=(i/n)*Math.PI*2+Math.random()*0.35;
const s=(big?5.5:4)+Math.random()*3;
this.particles.push({
kind:'star',x,y,vx:Math.cos(a)*s,vy:Math.sin(a)*s,
rot:Math.random()*Math.PI,life:15+Math.random()*8,max:23,
size:(big?16:11)+Math.random()*7,color,
});
}
this.spark(x,y,W,big?14:9,big?8:6);
this.ring(x,y,color);
this.ring(x,y,W);
this.paperBurst(x,y,color,big?10:6);
}
dust(x,y,n=8){
for(let i=0;i<n;i+=1){
this.particles.push({
kind:'dust',x:x+(Math.random()-0.5)*40,y:y-Math.random()*6,
vx:(Math.random()-0.5)*2.4,vy:-0.4-Math.random()*1.2,
life:20+Math.random()*14,max:34,size:4+Math.random()*6,color:'#c9b18a',
});
}
}
floater(x,y,text,color=W,big=false){
this.floaters.push({x,y,text,color,life:big?50:34,max:big?50:34,big,age:0});
}
caption(x,y,moveDef,color,damage){
const parts=[];
if(moveDef.reachCm)parts.push(`REACH ${moveDef.reachCm} CM${moveDef.shot?' SHOT':''}`);
if(damage!=null)parts.push(`${damage} DMG`);
this.captions=[{
x,y,color,
line1:(moveDef.name||'STRIKE').toUpperCase(),
line2:parts.join(' · '),
life:62,max:62,
}];
}
markReach(fighter,moveDef){
const front=fighter.x+fighter.facing*(fighter.width/2);
const tip=front+fighter.facing*moveDef.range;
this.reachMark={
x0:Math.min(front,tip),x1:Math.max(front,tip),
cm:moveDef.reachCm??0,color:fighter.def.accent,life:30,max:30,
};
}
paperBurst(x,y,color,n=16){
for(let i=0;i<n;i+=1){
const a=Math.random()*Math.PI*2;
const s=(0.3+Math.random()*0.8)*6;
this.particles.push({
kind:'paper',x,y,
vx:Math.cos(a)*s,vy:Math.sin(a)*s-3,
rot:Math.random()*Math.PI,vr:(Math.random()-0.5)*0.4,
life:26+Math.random()*16,max:42,size:4+Math.random()*6,
color:Math.random()<0.5?'#fdf6ec':color,
});
}
}
spawnProjectile(owner,moveDef,hits){
const y=owner.y-owner.height*0.62;
const x=owner.x+owner.facing*(owner.width/2+10);
this.projectiles.push({
x,y,vx:owner.facing*(moveDef.speed||11),
damage:moveDef.damage,hitstun:moveDef.hitstun,blockstun:moveDef.blockstun,
knockback:moveDef.knockback,launch:moveDef.launch||0,
owner,color:owner.def.accent,radius:moveDef.kind==='projectile'&&moveDef.hits?26:16,
hitsLeft:hits||1,life:150,kind:moveDef.id,
name:moveDef.name,reachCm:moveDef.reachCm,shot:!!moveDef.shot,
disc:!!moveDef.disc,bounced:false,
});
}
update(){
if(this.shake>0)this.shake*=0.86;
if(this.shake<0.4)this.shake=0;
if(this.flash>0)this.flash-=1;
for(const p of this.particles){
p.life-=1;
if(p.kind==='spark'||p.kind==='dust'){p.x+=p.vx;p.y+=p.vy;p.vy+=0.22;}
if(p.kind==='paper'){p.x+=p.vx;p.y+=p.vy;p.vy+=0.3;p.vx*=0.96;p.rot+=p.vr;}
if(p.kind==='star'){p.x+=p.vx;p.y+=p.vy;p.vx*=0.88;p.vy*=0.88;}
if(p.kind==='ring')p.size+=5;
}
this.particles=this.particles.filter((p)=>p.life>0);
for(const f of this.floaters){f.life-=1;f.y-=0.9;f.age=(f.age||0)+1;}
this.floaters=this.floaters.filter((f)=>f.life>0);
for(const c of this.captions)c.life-=1;
this.captions=this.captions.filter((c)=>c.life>0);
if(this.reachMark){
this.reachMark.life-=1;
if(this.reachMark.life<=0)this.reachMark=null;
}
}
updateProjectiles(fighters){
for(const pr of this.projectiles){
pr.x+=pr.vx;
pr.life-=1;
if(pr.disc&&!pr.bounced&&(pr.x<96||pr.x>ARENA.width-96)){
pr.vx=-pr.vx;
pr.bounced=true;
this.spark(pr.x,pr.y,pr.color,8,4);
}
if(Math.random()<0.5){
this.particles.push({
kind:'spark',x:pr.x+(Math.random()-0.5)*pr.radius,y:pr.y+(Math.random()-0.5)*pr.radius,
vx:(Math.random()-0.5)*2,vy:(Math.random()-0.5)*2,
life:10,max:10,size:2+Math.random()*2,color:pr.color,
});
}
for(const f of fighters){
if(f===pr.owner||f.state==='ko'||pr.hitsLeft<=0||f.invulnT>0)continue;
const box={x:pr.x-pr.radius,y:pr.y-pr.radius,w:pr.radius*2,h:pr.radius*2};
if(!boxesOverlap(box,f.hurtBox()))continue;
pr.hitsLeft-=1;
const blocked=(f.blocking||f.state==='blockstun')&&((f.facing===1&&pr.vx<0)||(f.facing===-1&&pr.vx>0));
const parry=blocked&&f.parryT<=MATCH.parryWindow;
const punish=!blocked&&!parry&&f.state==='attack'&&!!f.move&&f.stateT<=f.move.def.startup+f.move.def.active;
const fake={damage:pr.damage,hitstun:pr.hitstun,blockstun:pr.blockstun,knockback:pr.knockback,launch:pr.launch};
if(!blocked&&pr.owner.def.rule==='coil'&&(pr.owner.combo+1)%4===0)fake.damage+=4;
const res=parry?applyParry(pr.owner,f,this):f.takeHit(fake,pr.owner,{blocked});
if(!parry)pr.owner.gainMeter(10);
if(!blocked){
pr.owner.combo+=1;
pr.owner.comboTimer=70;
if(pr.owner.def.rule==='dart')pr.owner.gainMeter(6);
}
if(this.onHit&&!parry)this.onHit({attacker:pr.owner,defender:f,...res,blocked,move:pr,projectile:true,punish});
const hx=f.x-f.facing*(f.width/2);
const hy=f.y-f.height*0.62;
if(res.creaseBreak){
stageCreaseBreak(f,pr.owner,this);
}else if(parry){
}else if(blocked){
this.burst(hx,hy,'#9fd8ff',false);
this.hitstop=4;
this.addShake(2);
this.floater(f.x,f.y-f.height-118,'BLOCKED!','#9fd8ff',true);
}else{
this.burst(hx,hy,pr.owner.def.accent,pr.damage>=10);
this.hitstop=5;
this.addShake(4);
this.floater(f.x,f.y-f.height-18,`${res.damage}`,pr.owner.def.accent,false);
if(punish)this.floater(f.x+36,f.y-f.height-54,'PUNISH!','#ff5a3c',true);
this.caption(f.x,f.y-f.height-56,pr,pr.owner.def.accent,res.damage);
}
{pr.life=0;break;}
}
}
this.projectiles=this.projectiles.filter((p)=>p.life>0&&p.x>-80&&p.x<ARENA.width+80);
}
}
function applyParry(attacker,defender,fx){
const res=attacker.takeHit(
{damage:MATCH.parryDamage,hitstun:MATCH.parryStun,blockstun:0,knockback:6,launch:0},
defender,{blocked:false},
);
attacker.combo=0;
defender.gainMeter(MATCH.parryMeter);
const hx=defender.x-defender.facing*(defender.width/2);
const hy=defender.y-defender.height*0.62;
fx.spark(hx,hy,GOLD,26,9);
fx.ring(hx,hy,GOLD);
fx.ring(hx,hy,W);
for(let i=0;i<7;i+=1){
const a=Math.random()*Math.PI*2;
const s=2+Math.random()*5;
fx.particles.push({
kind:'spark',x:hx,y:hy,
vx:Math.cos(a)*s,vy:Math.sin(a)*s-1.5,
life:22,max:26,size:6+Math.random()*3.5,color:W,
});
}
fx.hitstop=8;
fx.addShake(6);
fx.burst(hx,hy,GOLD,true);
fx.floater(defender.x,defender.y-defender.height-152,'CRISP BLOCK!',W,true);
fx.floater(defender.x,defender.y-defender.height-44,'PARRY!',GOLD,true);
if(fx.onHit)fx.onHit({attacker:defender,defender:attacker,parry:true,damage:res.damage});
fx.floater(attacker.x,attacker.y-attacker.height-18,`${res.damage}`,GOLD,true);
return{...res,parry:true};
}
function stageCreaseBreak(defender,attacker,fx){
const hx=defender.x;
const hy=defender.y-defender.height*0.6;
fx.paperBurst(hx,hy,defender.def.color,20);
fx.ring(hx,hy,W);
fx.hitstop=9;
fx.addShake(7);
fx.floater(defender.x,defender.y-defender.height-52,'CREASE BREAK!','#ff5a3c',true);
fx.floater(defender.x,defender.y-defender.height-16,'PUNISH!',GOLD,true);
}
export function resolveAttack(attacker,defender,fx){
if(attacker.state!=='attack'||!attacker.move)return null;
const box=attacker.attackBox();
if(!box)return null;
const m=attacker.move.def;
const maxHits=m.hits||1;
if(attacker.move.hitsLanded>=maxHits)return null;
if(attacker.hasHit&&attacker.move.hitsLanded>=1&&maxHits===1)return null;
if(defender.state==='ko'||defender.invulnT>0)return null;
if(!boxesOverlap(box,defender.hurtBox()))return null;
const blocked=(defender.blocking||defender.state==='blockstun')&&defender.grounded&&m.kind!=='throw'
&&((defender.facing===1&&attacker.x>defender.x)||(defender.facing===-1&&attacker.x<defender.x));
const parry=blocked&&defender.parryT<=MATCH.parryWindow;
const punish=!blocked&&!parry&&defender.state==='attack'&&!!defender.move&&defender.stateT<=defender.move.def.startup+defender.move.def.active;
if(attacker.move.hitsLanded>0&&attacker.stateT-(attacker.move.lastHitFrame||0)<12)return null;
let res;
if(parry){
res=applyParry(attacker,defender,fx);
}else{
const coilHit=!blocked&&attacker.def.rule==='coil'&&(attacker.combo+1)%4===0;
res=defender.takeHit(coilHit?{...m,damage:m.damage+4}:m,attacker,{blocked});
}
if(attacker.move){
attacker.move.hitsLanded+=1;
attacker.move.lastHitFrame=attacker.stateT;
}
attacker.hasHit=true;
attacker.gainMeter(parry?0:(blocked?MATCH.meterOnBlock:MATCH.meterOnHit));
if(!blocked&&!parry&&m.shot&&attacker.def.rule==='dart')attacker.gainMeter(6);
if(fx.onHit&&!parry)fx.onHit({attacker,defender,...res,blocked,move:m,punish});
if(!blocked){
attacker.combo+=1;
attacker.comboTimer=70;
}else{
attacker.combo=0;
}
const hx=defender.x-defender.facing*(defender.width/2);
const hy=defender.y-defender.height*0.62;
if(!parry)fx.markReach(attacker,m);
if(res.creaseBreak){
stageCreaseBreak(defender,attacker,fx);
}else if(parry){
}else if(blocked){
fx.burst(hx,hy,'#9fd8ff',false);
fx.hitstop=4;
fx.addShake(2);
fx.floater(defender.x,defender.y-defender.height-118,'BLOCKED!','#9fd8ff',true);
fx.caption(defender.x,defender.y-defender.height-56,m,attacker.def.accent,res.damage);
}else{
const heavy=m.damage>=10;
fx.burst(hx,hy,attacker.def.accent,heavy);
fx.hitstop=heavy?7:4;
fx.addShake(heavy?7:3.5);
fx.floater(defender.x,defender.y-defender.height-18,`${res.damage}`,attacker.def.accent,heavy);
if(punish)fx.floater(defender.x+36,defender.y-defender.height-54,'PUNISH!','#ff5a3c',true);
fx.caption(defender.x,defender.y-defender.height-56,m,attacker.def.accent,res.damage);
if(attacker.combo>=2)fx.floater(attacker.x,attacker.y-attacker.height-44,`${attacker.combo} HITS!`,GOLD,true);
}
if(attacker.move&&!attacker.move.projectileSpawned&&(m.kind==='projectile')){
attacker.move.projectileSpawned=true;
fx.spawnProjectile(attacker,m,m.hits||1);
}
return{attacker,defender,...res,blocked,move:m,punish};
}
export function spawnMoveEffects(attacker,fx){
if(attacker.state!=='attack'||!attacker.move)return;
const m=attacker.move.def;
if(attacker.stateT!==m.startup)return;
if(m.kind==='projectile'&&!attacker.move.projectileSpawned){
attacker.move.projectileSpawned=true;
fx.spawnProjectile(attacker,m,m.hits||1);
}
if(m.kind==='slam'&&attacker.grounded){
fx.addShake(8);
fx.dust(attacker.x,ARENA.groundY,14);
fx.ring(attacker.x,ARENA.groundY-6,attacker.def.accent);
}
}
