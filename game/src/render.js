import{ARENA,FIGHTERS,LADDER,FIGHTER_BY_ID,MOVE_SLOTS,STAGES,PATTERNS,TRIAL_TYPES,contentLine,badgeFor,isLocked}from './config.js';
import{stepLabel}from './trials.js';
const GOLD='#ffd94a';const W='#ffffff';const W85='rgba(255,255,255,0.85)';
let currentStage='night';
export function setStage(id){currentStage=id;}
function rr(ctx,x,y,w,h,r){
ctx.beginPath();
ctx.moveTo(x+r,y);
ctx.arcTo(x+w,y,x+w,y+h,r);
ctx.arcTo(x+w,y+h,x,y+h,r);
ctx.arcTo(x,y+h,x,y,r);
ctx.arcTo(x,y,x+w,y,r);
ctx.closePath();
}
function text(ctx,str,x,y,size,color,align='center',weight=800,font='system-ui, sans-serif'){
ctx.fillStyle=color;
ctx.font=`${weight} ${size}px ${font}`;
ctx.textAlign=align;
ctx.textBaseline='middle';
ctx.fillText(str,x,y);
}
function outlineText(ctx,str,x,y,size,color,stroke='rgba(0,0,0,0.65)',weight=900){
ctx.font=`${weight} ${size}px system-ui, sans-serif`;
ctx.textAlign='center';
ctx.textBaseline='middle';
ctx.lineWidth=Math.max(2,size/8);
ctx.strokeStyle=stroke;
ctx.strokeText(str,x,y);
ctx.fillStyle=color;
ctx.fillText(str,x,y);
}
function facet(ctx,pts,fill,flash){
ctx.beginPath();
ctx.moveTo(pts[0][0],pts[0][1]);
for(let i=1;i<pts.length;i+=1)ctx.lineTo(pts[i][0],pts[i][1]);
ctx.closePath();
ctx.fillStyle=flash?W:fill;
ctx.fill();
ctx.strokeStyle='rgba(74, 48, 24, 0.45)';
ctx.lineWidth=1.4;
ctx.stroke();
}
function crease(ctx,x0,y0,x1,y1,flash){
if(flash)return;
ctx.strokeStyle='rgba(74, 48, 24, 0.35)';
ctx.lineWidth=1.2;
ctx.beginPath();
ctx.moveTo(x0,y0);
ctx.lineTo(x1,y1);
ctx.stroke();
}
function star(ctx,cx,cy,r,fill,strokeOnly=false){
ctx.beginPath();
for(let i=0;i<10;i+=1){
const rad=i%2===0?r:r*0.45;
const a=-Math.PI/2+i*Math.PI/5;
const x=cx+Math.cos(a)*rad;
const y=cy+Math.sin(a)*rad;
if(i===0)ctx.moveTo(x,y);
else ctx.lineTo(x,y);
}
ctx.closePath();
if(strokeOnly){
ctx.strokeStyle=fill;
ctx.lineWidth=1.6;
ctx.stroke();
}else{
ctx.fillStyle=fill;
ctx.fill();
}
}
export function cmToPx(cm){
return ARENA.leftWall+(cm/ARENA.rulerCm)*(ARENA.rightWall-ARENA.leftWall);
}
function drawRuler(ctx){
const{groundY,leftWall,rightWall,rulerCm}=ARENA;
const g=ctx.createLinearGradient(0,groundY,0,groundY+36);
g.addColorStop(0,'#e8c88f');
g.addColorStop(1,'#c49a5c');
ctx.fillStyle=g;
ctx.fillRect(leftWall-14,groundY,rightWall-leftWall+28,36);
ctx.strokeStyle='#7a5a2e';
ctx.lineWidth=2;
ctx.strokeRect(leftWall-14,groundY,rightWall-leftWall+28,36);
ctx.fillStyle='#4a3418';
ctx.font='700 12px system-ui, sans-serif';
ctx.textAlign='center';
ctx.textBaseline='middle';
for(let cm=0;cm<=rulerCm;cm+=1){
const x=cmToPx(cm);
const tall=cm%5===0;
ctx.fillRect(x-0.75,groundY,1.5,tall?13:7);
if(tall)ctx.fillText(String(cm),x,groundY+25);
}
}
export function drawScreenRuler(ctx,topY){
const x0=16;
const x1=ARENA.width-16;
const h=48;
const g=ctx.createLinearGradient(0,topY,0,topY+h);
g.addColorStop(0,'#e8c88f');
g.addColorStop(1,'#c49a5c');
ctx.fillStyle=g;
ctx.fillRect(x0,topY,x1-x0,h);
ctx.strokeStyle='#7a5a2e';
ctx.lineWidth=2;
ctx.strokeRect(x0,topY,x1-x0,h);
ctx.fillStyle='#4a3418';
ctx.font='700 13px system-ui, sans-serif';
ctx.textAlign='center';
ctx.textBaseline='middle';
for(let cm=0;cm<=ARENA.rulerCm;cm+=1){
const x=x0+(cm/ARENA.rulerCm)*(x1-x0);
const tall=cm%5===0;
ctx.fillRect(x-0.75,topY,1.5,tall?16:9);
if(tall)ctx.fillText(String(cm),Math.max(x0+13,Math.min(x1-13,x)),topY+35);
}
}
export function drawReachBracketScreen(ctx,fx,mapX,topY){
const m=fx&&fx.reachMark;
if(!m)return;
const a=Math.max(0,m.life/m.max);
ctx.save();
ctx.globalAlpha=Math.min(1,a*1.8)*0.92;
ctx.fillStyle=m.color;
const bx0=mapX?mapX(m.x0):m.x0;
const bx1=mapX?mapX(m.x1):m.x1;
ctx.fillRect(bx0,topY+3,bx1-bx0,6);
ctx.fillRect(bx0,topY-1,4,13);
ctx.fillRect(bx1-4,topY-1,4,13);
ctx.restore();
}
function deskFill(ctx,c0,c1){
const g=ctx.createLinearGradient(0,ARENA.groundY,0,ARENA.height+300);
g.addColorStop(0,c0);
g.addColorStop(1,c1);
ctx.fillStyle=g;
ctx.fillRect(0,ARENA.groundY,ARENA.width,ARENA.height-ARENA.groundY+300);
}
function mugP(ctx,x,y,c){
ctx.fillStyle=c;
ctx.fillRect(x,y-34,30,34);
ctx.strokeStyle=c;
ctx.lineWidth=6;
ctx.beginPath();
ctx.arc(x+36,y-17,10,-1.1,1.1);
ctx.stroke();
}
function plantP(ctx,x,y,s,c,pot){
ctx.fillStyle=pot||'#a34d2e';
ctx.beginPath();
ctx.moveTo(x-16*s,y);
ctx.lineTo(x-11*s,y-20*s);
ctx.lineTo(x+11*s,y-20*s);
ctx.lineTo(x+16*s,y);
ctx.closePath();
ctx.fill();
ctx.strokeStyle=c;
ctx.lineWidth=5*s;
for(let i=0;i<5;i+=1){
const a=-0.5+i*0.28;
ctx.beginPath();
ctx.moveTo(x,y-18*s);
ctx.quadraticCurveTo(x+Math.sin(a)*26*s,y-44*s,x+Math.sin(a)*44*s,y-52*s-Math.cos(a)*12*s);
ctx.stroke();
}
}
function stackP(ctx,x,y,n){
for(let i=0;i<n;i+=1){
ctx.fillStyle=i%2?'#e9e2d2':'#fdf6ec';
ctx.fillRect(x+(i%3)*3,y-7-i*7,86,6);
}
}
function booksH(ctx,x,y,cols){
let by=y;
for(let i=0;i<cols.length;i+=1){
const w=96-i*9;
ctx.fillStyle=cols[i];
ctx.fillRect(x,by-17,w,16);
ctx.fillStyle='rgba(253, 246, 236, 0.8)';
ctx.fillRect(x+7,by-13,w-14,3);
by-=17;
}
}
function drawNightDesk(ctx,t){
const{width,groundY}=ARENA;
const wall=ctx.createLinearGradient(0,0,0,groundY);
wall.addColorStop(0,'#101c33');
wall.addColorStop(1,'#1d2f52');
ctx.fillStyle=wall;
ctx.fillRect(0,0,width,groundY);
ctx.fillStyle='#0a1220';
ctx.fillRect(800,330,190,135);
ctx.strokeStyle='#c9a86a';
ctx.lineWidth=8;
ctx.strokeRect(800,330,190,135);
ctx.fillStyle='#274268';
ctx.fillRect(812,342,166,111);
ctx.fillStyle='#fdf6ec';
ctx.beginPath();
ctx.moveTo(850,424);
ctx.lineTo(905,364);
ctx.lineTo(930,419);
ctx.lineTo(892,402);
ctx.lineTo(878,430);
ctx.closePath();
ctx.fill();
const books=[
[850,584,150,28,'#7a2e35'],[862,554,132,28,'#2e5a7a'],[874,526,112,26,'#8a6d2e'],
];
for(const[x,y,w,h,c]of books){
ctx.fillStyle=c;
ctx.fillRect(x,y,w,h);
ctx.fillStyle='rgba(253, 246, 236, 0.85)';
ctx.fillRect(x+8,y+5,w-16,4);
ctx.fillRect(x+8,y+h-9,w-16,3);
}
ctx.fillStyle='#31435f';
ctx.fillRect(398,556,54,56);
ctx.strokeStyle='#e8c88f';
ctx.lineWidth=5;
ctx.beginPath();
ctx.moveTo(410,556);ctx.lineTo(402,506);
ctx.moveTo(426,556);ctx.lineTo(428,498);
ctx.moveTo(442,556);ctx.lineTo(454,510);
ctx.stroke();
ctx.strokeStyle='#0a0f1a';
ctx.lineWidth=10;
ctx.beginPath();
ctx.moveTo(185,612);
ctx.lineTo(222,418);
ctx.lineTo(282,348);
ctx.stroke();
ctx.fillStyle='#0a0f1a';
ctx.beginPath();
ctx.moveTo(252,320);
ctx.lineTo(356,344);
ctx.lineTo(330,396);
ctx.lineTo(238,368);
ctx.closePath();
ctx.fill();
const glow=ctx.createRadialGradient(420,390,40,420,390,540);
glow.addColorStop(0,'rgba(255, 214, 140, 0.30)');
glow.addColorStop(1,'rgba(255, 214, 140, 0)');
ctx.fillStyle=glow;
ctx.fillRect(0,0,width,groundY);
ctx.fillStyle='rgba(255, 230, 170, 0.7)';
for(let i=0;i<16;i+=1){
const ex=200+((i*149+t*0.3)%700);
const ey=250+((i*83+t*0.18)%310);
ctx.globalAlpha=0.15+0.3*Math.abs(Math.sin(t*0.02+i));
ctx.fillRect(ex,ey,3,3);
}
ctx.globalAlpha=1;
deskFill(ctx,'#4a3421','#241708');
mugP(ctx,96,ARENA.groundY,'#b0483a');
for(const[nx,ny,nc]of[[64,150,GOLD],[110,168,'#ff9ecf'],[84,208,'#a5f2ff']]){
ctx.save();
ctx.translate(nx,ny);
ctx.rotate(0.08);
ctx.globalAlpha=0.92;
ctx.fillStyle=nc;
ctx.fillRect(-17,-17,34,34);
ctx.restore();
}
ctx.globalAlpha=1;
const cone=ctx.createLinearGradient(0,330,0,ARENA.groundY);
cone.addColorStop(0,'rgba(255, 214, 140, 0.16)');
cone.addColorStop(1,'rgba(255, 214, 140, 0)');
ctx.fillStyle=cone;
ctx.beginPath();
ctx.moveTo(258,330);
ctx.lineTo(352,338);
ctx.lineTo(430,ARENA.groundY);
ctx.lineTo(150,ARENA.groundY);
ctx.closePath();
ctx.fill();
ctx.strokeStyle='#c9a86a';
ctx.lineWidth=10;
ctx.strokeRect(1212,60,150,300);
ctx.beginPath();
ctx.moveTo(1212,210);
ctx.lineTo(1362,210);
ctx.stroke();
}
function drawRainWindow(ctx,t){
const{width,groundY}=ARENA;
const out=ctx.createLinearGradient(0,0,0,groundY);
out.addColorStop(0,'#8fa8a0');
out.addColorStop(0.6,'#6d8a80');
out.addColorStop(1,'#55705f');
ctx.fillStyle=out;
ctx.fillRect(0,0,width,groundY);
ctx.fillStyle='rgba(46, 74, 54, 0.5)';
for(const[x,y,r]of[[220,420,130],[520,470,170],[880,430,150],[1150,480,120]]){
ctx.beginPath();
ctx.arc(x,y,r,0,Math.PI*2);
ctx.fill();
}
ctx.strokeStyle='rgba(240, 248, 255, 0.5)';
ctx.lineWidth=2;
for(let i=0;i<26;i+=1){
const x=(i*173)%width;
const y=((i*211+t*(2.2+(i%4)*0.5))%(groundY+80))-40;
ctx.beginPath();
ctx.moveTo(x,y);
ctx.lineTo(x-3,y+26+(i%3)*8);
ctx.stroke();
}
ctx.fillStyle='rgba(240, 248, 255, 0.65)';
for(let i=0;i<34;i+=1){
const x=(i*97+40)%width;
const y=(i*61+30)%(groundY-60);
ctx.beginPath();
ctx.arc(x,y,1.6+(i%3),0,Math.PI*2);
ctx.fill();
}
ctx.strokeStyle='#e8e2d4';
ctx.lineWidth=16;
ctx.strokeRect(8,8,width-16,groundY-8);
ctx.lineWidth=10;
ctx.beginPath();
ctx.moveTo(width/2,0);
ctx.lineTo(width/2,groundY);
ctx.moveTo(0,groundY*0.52);
ctx.lineTo(width,groundY*0.52);
ctx.stroke();
ctx.fillStyle='#a34d2e';
ctx.beginPath();
ctx.moveTo(250,612);
ctx.lineTo(262,548);
ctx.lineTo(322,548);
ctx.lineTo(334,612);
ctx.closePath();
ctx.fill();
ctx.strokeStyle='#2e6b3e';
ctx.lineWidth=6;
for(let i=0;i<5;i+=1){
const a=-0.5+i*0.28;
ctx.beginPath();
ctx.moveTo(292,548);
ctx.quadraticCurveTo(292+Math.sin(a)*40,548-44-Math.cos(a)*10,292+Math.sin(a)*62,548-62-Math.cos(a)*22);
ctx.stroke();
}
ctx.fillStyle='#31556e';
ctx.fillRect(936,560,58,52);
ctx.strokeStyle='#31556e';
ctx.lineWidth=6;
ctx.beginPath();
ctx.arc(1002,586,13,-1.1,1.1);
ctx.stroke();
deskFill(ctx,'#ddd5c2','#a89a7c');
ctx.fillStyle='#274b52';
ctx.beginPath();
ctx.moveTo(0,0);
ctx.lineTo(74,0);
ctx.quadraticCurveTo(52,200,66,400);
ctx.quadraticCurveTo(76,520,58,ARENA.groundY);
ctx.lineTo(0,ARENA.groundY);
ctx.closePath();
ctx.fill();
ctx.fillStyle='rgba(255,255,255,0.07)';
ctx.fillRect(14,0,10,ARENA.groundY);
ctx.fillStyle='#274b52';
ctx.fillRect(1246,0,34,ARENA.groundY);
ctx.strokeStyle='rgba(240, 248, 255, 0.28)';
ctx.lineWidth=2;
for(let i=0;i<7;i+=1){
const sx=140+i*160;
ctx.beginPath();
ctx.moveTo(sx,90+(i%3)*60);
ctx.quadraticCurveTo(sx+5,240,sx-3,360+(i%2)*60);
ctx.stroke();
}
ctx.fillStyle='rgba(230, 244, 255, 0.16)';
ctx.beginPath();
ctx.ellipse(420,ARENA.groundY+22,150,10,0,0,Math.PI*2);
ctx.fill();
ctx.beginPath();
ctx.ellipse(880,ARENA.groundY+34,90,7,0,0,Math.PI*2);
ctx.fill();
}
function luxe(ctx,warm,t){
for(const cx of[330,950]){
const g=ctx.createLinearGradient(0,0,0,ARENA.groundY);
g.addColorStop(0,warm);
g.addColorStop(1,'rgba(255,255,255,0)');
ctx.fillStyle=g;
ctx.beginPath();
ctx.moveTo(cx-46,0);
ctx.lineTo(cx+46,0);
ctx.lineTo(cx+195,ARENA.groundY);
ctx.lineTo(cx-195,ARENA.groundY);
ctx.closePath();
ctx.fill();
const pool=ctx.createRadialGradient(cx,ARENA.groundY,20,cx,ARENA.groundY,300);
pool.addColorStop(0,warm);
pool.addColorStop(1,'rgba(255,255,255,0)');
ctx.fillStyle=pool;
ctx.fillRect(cx-300,ARENA.groundY-190,600,240);
ctx.fillStyle='rgba(255, 244, 214, 0.5)';
for(let i=0;i<5;i+=1){
const mx=cx-120+((i*67+t*0.35)%240);
const my=90+((i*83+t*0.22)%400);
ctx.globalAlpha=0.10+0.16*Math.abs(Math.sin(t*0.015+i*1.7));
ctx.fillRect(mx,my,2.6,2.6);
}
ctx.globalAlpha=1;
}
const gl=ctx.createLinearGradient(0,ARENA.groundY,0,ARENA.groundY+56);
gl.addColorStop(0,'rgba(255,255,255,0.18)');
gl.addColorStop(1,'rgba(255,255,255,0)');
ctx.fillStyle=gl;
ctx.fillRect(0,ARENA.groundY,ARENA.width,56);
const v=ctx.createRadialGradient(640,330,300,640,360,800);
v.addColorStop(0,'rgba(0,0,0,0)');
v.addColorStop(1,'rgba(0,0,0,0.36)');
ctx.fillStyle=v;
ctx.fillRect(0,0,ARENA.width,ARENA.height);
}
function drawDrafting(ctx,t){
const{width,groundY}=ARENA;
const wall=ctx.createLinearGradient(0,0,0,groundY);
wall.addColorStop(0,'#274a73');
wall.addColorStop(1,'#1d3a5f');
ctx.fillStyle=wall;
ctx.fillRect(0,0,width,groundY);
ctx.strokeStyle='rgba(160, 200, 240, 0.16)';
ctx.lineWidth=1;
for(let x=40;x<width;x+=40){ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x,groundY);ctx.stroke();}
for(let y=40;y<groundY;y+=40){ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(width,y);ctx.stroke();}
ctx.fillStyle='#e9f1f8';
ctx.fillRect(120,90,700,440);
ctx.strokeStyle='rgba(39, 74, 115, 0.55)';
ctx.lineWidth=2;
ctx.strokeRect(150,120,640,380);
ctx.beginPath();
ctx.arc(460,310,120,0,Math.PI*2);
ctx.stroke();
ctx.beginPath();
ctx.arc(460,310,62,0,Math.PI*2);
ctx.stroke();
ctx.beginPath();
ctx.moveTo(200,440);ctx.lineTo(560,180);ctx.lineTo(720,380);ctx.stroke();
ctx.strokeStyle='#0a0f1a';
ctx.lineWidth=10;
ctx.beginPath();
ctx.moveTo(1130,612);ctx.lineTo(1080,420);ctx.lineTo(1010,350);
ctx.stroke();
ctx.fillStyle='#0a0f1a';
ctx.beginPath();
ctx.moveTo(982,322);ctx.lineTo(1086,346);ctx.lineTo(1060,398);ctx.lineTo(968,368);
ctx.closePath();
ctx.fill();
const glow=ctx.createRadialGradient(1010,380,30,1010,380,480);
glow.addColorStop(0,'rgba(255, 226, 160, 0.28)');
glow.addColorStop(1,'rgba(255, 226, 160, 0)');
ctx.fillStyle=glow;
ctx.fillRect(0,0,width,groundY);
ctx.fillStyle='#c8a06a';
ctx.beginPath();
ctx.moveTo(120,612);ctx.lineTo(300,612);ctx.lineTo(210,470);
ctx.closePath();
ctx.fill();
ctx.fillStyle='#a87f4e';
ctx.beginPath();
ctx.moveTo(150,612);ctx.lineTo(290,612);ctx.lineTo(214,492);
ctx.closePath();
ctx.fill();
deskFill(ctx,'#6a5136','#382816');
for(let i=0;i<3;i+=1){
ctx.save();
ctx.translate(1150+i*34,ARENA.groundY);
ctx.rotate(-0.10-i*0.05);
ctx.fillStyle=i===1?'#dfe9f2':'#f4f8fb';
ctx.fillRect(-11,-190,22,190);
ctx.fillStyle='#7ea6c9';
ctx.fillRect(-11,-52,22,10);
ctx.restore();
}
ctx.strokeStyle='#5a4632';
ctx.lineWidth=5;
ctx.beginPath();
ctx.moveTo(688,168);
ctx.lineTo(636,306);
ctx.moveTo(688,168);
ctx.lineTo(748,296);
ctx.stroke();
ctx.fillStyle='#8a6a3a';
ctx.beginPath();
ctx.arc(688,168,9,0,Math.PI*2);
ctx.fill();
ctx.strokeStyle='rgba(90, 55, 20, 0.35)';
ctx.lineWidth=5;
ctx.beginPath();
ctx.arc(430,ARENA.groundY+44,26,0,Math.PI*2);
ctx.stroke();
ctx.strokeStyle='rgba(90, 55, 20, 0.18)';
ctx.beginPath();
ctx.arc(438,ARENA.groundY+48,32,0,Math.PI*2);
ctx.stroke();
}
function drawShelf(ctx,t){
const{width,groundY}=ARENA;
const wall=ctx.createLinearGradient(0,0,0,groundY);
wall.addColorStop(0,'#54371f');
wall.addColorStop(1,'#33200f');
ctx.fillStyle=wall;
ctx.fillRect(0,0,width,groundY);
const spineCols=['#7a2e35','#2e5a7a','#8a6d2e','#3e6b3a','#6a3a7a','#a35a2a','#2a7a7a','#93503a'];
for(const shelfY of[190,380]){
let bx=90;
let i=0;
while(bx<1150){
const bw=26+((i*37)%22);
const bh=118+((i*53)%30);
ctx.fillStyle=spineCols[(i+(shelfY===380?3:0))%spineCols.length];
ctx.fillRect(bx,shelfY-bh,bw,bh);
ctx.fillStyle='rgba(253, 246, 236, 0.75)';
ctx.fillRect(bx+4,shelfY-bh+10,bw-8,4);
ctx.fillRect(bx+4,shelfY-22,bw-8,3);
bx+=bw+5;
i+=1;
}
ctx.fillStyle='#241608';
ctx.fillRect(60,shelfY,1160,14);
ctx.fillStyle='rgba(255, 210, 140, 0.10)';
ctx.fillRect(60,shelfY+14,1160,26);
}
const glow=ctx.createRadialGradient(640,200,60,640,260,620);
glow.addColorStop(0,'rgba(255, 205, 130, 0.20)');
glow.addColorStop(1,'rgba(255, 205, 130, 0)');
ctx.fillStyle=glow;
ctx.fillRect(0,0,width,groundY);
deskFill(ctx,'#4a2f18','#201204');
ctx.strokeStyle='#1c1005';
ctx.lineWidth=9;
ctx.beginPath();
ctx.moveTo(96,ARENA.groundY);
ctx.lineTo(120,ARENA.groundY-120);
ctx.stroke();
ctx.fillStyle='#e8a33c';
ctx.beginPath();
ctx.moveTo(96,ARENA.groundY-118);
ctx.lineTo(152,ARENA.groundY-118);
ctx.lineTo(140,ARENA.groundY-82);
ctx.lineTo(108,ARENA.groundY-82);
ctx.closePath();
ctx.fill();
const lg=ctx.createRadialGradient(124,ARENA.groundY-84,8,124,ARENA.groundY-84,120);
lg.addColorStop(0,'rgba(255, 200, 110, 0.35)');
lg.addColorStop(1,'rgba(255, 200, 110, 0)');
ctx.fillStyle=lg;
ctx.fillRect(0,ARENA.groundY-210,260,220);
ctx.save();
ctx.translate(172,ARENA.groundY);
ctx.rotate(-0.22);
ctx.fillStyle='#2e5a7a';
ctx.fillRect(-14,-104,28,104);
ctx.restore();
ctx.fillStyle='#241608';
ctx.fillRect(1052,54,124,92);
ctx.fillStyle='#c9d8e8';
ctx.fillRect(1060,62,108,76);
facet(ctx,[[1068,130],[1100,92],[1124,118],[1140,100],[1158,130]],'#7a9ab0',false);
stackP(ctx,1064,ARENA.groundY,5);
plantP(ctx,1150,ARENA.groundY,1.1,'#3e6b3a');
}
function drawKitchen(ctx,t){
const{width,groundY}=ARENA;
const wall=ctx.createLinearGradient(0,0,0,groundY);
wall.addColorStop(0,'#e6ede8');
wall.addColorStop(1,'#c3d2c8');
ctx.fillStyle=wall;
ctx.fillRect(0,0,width,groundY);
ctx.strokeStyle='rgba(90, 110, 96, 0.35)';
ctx.lineWidth=2;
for(let x=0;x<=width;x+=106){ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x,groundY);ctx.stroke();}
for(let y=0;y<=groundY;y+=76){ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(width,y);ctx.stroke();}
const sun=ctx.createLinearGradient(0,0,700,0);
sun.addColorStop(0,'rgba(255, 236, 170, 0.5)');
sun.addColorStop(1,'rgba(255, 236, 170, 0)');
ctx.fillStyle=sun;
ctx.fillRect(0,0,700,groundY);
ctx.fillStyle='#b0483a';
ctx.fillRect(950,470,120,142);
ctx.fillStyle='#fdf6ec';
ctx.fillRect(962,482,96,54);
ctx.fillStyle='#7a2e24';
ctx.fillRect(962,548,96,8);
ctx.fillStyle='#31556e';
ctx.fillRect(170,540,64,72);
ctx.strokeStyle='#31556e';
ctx.lineWidth=7;
ctx.beginPath();
ctx.arc(242,576,15,-1.1,1.1);
ctx.stroke();
ctx.fillStyle='#e8e2d4';
ctx.fillRect(176,528,52,14);
deskFill(ctx,'#c9b995','#8a7a5c');
ctx.strokeStyle='#5a4632';
ctx.lineWidth=6;
ctx.beginPath();
ctx.moveTo(880,108);
ctx.lineTo(1210,108);
ctx.stroke();
ctx.fillStyle='#3d4650';
ctx.fillRect(936,108,10,74);
ctx.beginPath();
ctx.ellipse(941,196,13,17,0,0,Math.PI*2);
ctx.fill();
ctx.fillRect(1030,108,26,10);
ctx.fillRect(1038,118,10,64);
ctx.fillRect(1120,108,8,58);
ctx.beginPath();
ctx.arc(1124,180,14,0,Math.PI*2);
ctx.fill();
ctx.fillStyle='#8a6a42';
ctx.fillRect(56,318,240,12);
for(const[jx,jw,jh,jc]of[[76,52,74,'rgba(232, 164, 60, 0.75)'],[142,44,58,'rgba(200, 70, 50, 0.7)'],[200,58,84,'rgba(240, 230, 200, 0.8)']]){
ctx.fillStyle='rgba(220, 232, 238, 0.5)';
ctx.fillRect(jx,318-jh,jw,jh);
ctx.fillStyle=jc;
ctx.fillRect(jx+5,318-jh+16,jw-10,jh-22);
ctx.fillStyle='#6a5136';
ctx.fillRect(jx-3,318-jh-8,jw+6,9);
}
ctx.fillStyle='#31556e';
ctx.beginPath();
ctx.ellipse(1152,ARENA.groundY-16,54,20,0,0,Math.PI);
ctx.fill();
for(const[fx2,fy2,fc2]of[[1124,-34,'#e2543e'],[1152,-42,'#f2a541'],[1180,-34,'#8fce3c']]){
ctx.fillStyle=fc2;
ctx.beginPath();
ctx.arc(fx2,ARENA.groundY+fy2,14,0,Math.PI*2);
ctx.fill();
}
}
function drawClassroom(ctx,t){
const{width,groundY}=ARENA;
const wall=ctx.createLinearGradient(0,0,0,groundY);
wall.addColorStop(0,'#c9b98d');
wall.addColorStop(1,'#a89468');
ctx.fillStyle=wall;
ctx.fillRect(0,0,width,groundY);
ctx.fillStyle='#1e4634';
ctx.fillRect(180,60,920,400);
ctx.strokeStyle='#8a6a3a';
ctx.lineWidth=12;
ctx.strokeRect(180,60,920,400);
ctx.strokeStyle='rgba(240, 248, 240, 0.75)';
ctx.lineWidth=3;
ctx.beginPath();
ctx.moveTo(240,150);ctx.lineTo(520,150);
ctx.moveTo(240,200);ctx.lineTo(610,200);
ctx.moveTo(240,250);ctx.lineTo(470,250);
ctx.stroke();
ctx.beginPath();
ctx.arc(830,300,74,0,Math.PI*2);
ctx.stroke();
ctx.beginPath();
ctx.moveTo(770,370);ctx.lineTo(890,230);
ctx.stroke();
ctx.fillStyle='rgba(240, 248, 240, 0.8)';
ctx.font='700 34px system-ui, sans-serif';
ctx.textAlign='left';
ctx.textBaseline='middle';
ctx.fillText('a² + b² = c²',700,140);
ctx.fillText('FOLD!',250,330);
ctx.fillStyle='#fdf6ec';
ctx.fillRect(300,470,54,10);
ctx.fillStyle='#e84a5f';
ctx.fillRect(370,470,40,10);
deskFill(ctx,'#8a6a42','#4f3a1e');
ctx.fillStyle='#fdf6ec';
ctx.beginPath();
ctx.arc(1158,128,40,0,Math.PI*2);
ctx.fill();
ctx.strokeStyle='#5a4632';
ctx.lineWidth=6;
ctx.stroke();
ctx.lineWidth=4;
ctx.beginPath();
ctx.moveTo(1158,128);
ctx.lineTo(1158,102);
ctx.moveTo(1158,128);
ctx.lineTo(1178,138);
ctx.stroke();
booksH(ctx,84,ARENA.groundY,['#7a2e35','#2e5a7a','#8a6d2e']);
ctx.fillStyle='#d23b2e';
ctx.beginPath();
ctx.arc(1186,ARENA.groundY-13,15,0,Math.PI*2);
ctx.fill();
ctx.strokeStyle='#5a4632';
ctx.lineWidth=3;
ctx.beginPath();
ctx.moveTo(1186,ARENA.groundY-26);
ctx.lineTo(1190,ARENA.groundY-36);
ctx.stroke();
ctx.fillStyle='#3e6b3a';
ctx.beginPath();
ctx.ellipse(1198,ARENA.groundY-34,8,4,0.5,0,Math.PI*2);
ctx.fill();
star(ctx,1018,148,16,'rgba(240, 248, 240, 0.8)');
ctx.fillStyle='rgba(240, 248, 240, 0.75)';
ctx.font='700 22px system-ui, sans-serif';
ctx.textAlign='left';
ctx.fillText('3 + 4 = 7',952,404);
}
function drawPiano(ctx,t){
const{width,groundY}=ARENA;
const wall=ctx.createLinearGradient(0,0,0,groundY);
wall.addColorStop(0,'#17171e');
wall.addColorStop(1,'#0a0a0e');
ctx.fillStyle=wall;
ctx.fillRect(0,0,width,groundY);
ctx.fillStyle='rgba(230, 220, 190, 0.9)';
for(let i=0;i<5;i+=1){
const cx=240+i*200;
ctx.beginPath();
ctx.arc(cx,120+(i%2)*36,3.2,0,Math.PI*2);
ctx.fill();
}
ctx.strokeStyle='rgba(200, 180, 120, 0.35)';
ctx.lineWidth=3;
ctx.beginPath();
ctx.moveTo(120,470);ctx.lineTo(1160,470);
ctx.stroke();
const lid=ctx.createLinearGradient(0,groundY,0,ARENA.height+300);
lid.addColorStop(0,'#17171c');
lid.addColorStop(0.25,'#050507');
lid.addColorStop(1,'#000000');
ctx.fillStyle=lid;
ctx.fillRect(0,groundY,width,ARENA.height-groundY+300);
const kw=(ARENA.rightWall-ARENA.leftWall+28)/25;
ctx.fillStyle='#f2ede0';
ctx.fillRect(ARENA.leftWall-14,groundY,ARENA.rightWall-ARENA.leftWall+28,34);
ctx.fillStyle='#0c0c0e';
for(let i=0;i<25;i+=1){
const kx=ARENA.leftWall-14+i*kw;
ctx.fillRect(kx,groundY,1.6,34);
if(![0,3].includes(i%7))ctx.fillRect(kx+kw*0.62,groundY,kw*0.52,21);
}
ctx.strokeStyle='#3a3a42';
ctx.lineWidth=2;
ctx.strokeRect(ARENA.leftWall-14,groundY,ARENA.rightWall-ARENA.leftWall+28,34);
const kg=ctx.createLinearGradient(ARENA.leftWall,0,ARENA.rightWall,0);
kg.addColorStop(0,'rgba(255,255,255,0)');
kg.addColorStop(0.5,'rgba(255,255,255,0.20)');
kg.addColorStop(1,'rgba(255,255,255,0)');
ctx.fillStyle=kg;
ctx.fillRect(ARENA.leftWall-14,groundY,ARENA.rightWall-ARENA.leftWall+28,10);
ctx.fillStyle='#3a2415';
ctx.beginPath();
ctx.moveTo(1128,ARENA.groundY);
ctx.lineTo(1144,ARENA.groundY-104);
ctx.lineTo(1172,ARENA.groundY-104);
ctx.lineTo(1188,ARENA.groundY);
ctx.closePath();
ctx.fill();
ctx.strokeStyle='#e8c88f';
ctx.lineWidth=4;
const pa=Math.sin(t*0.045)*0.5;
ctx.beginPath();
ctx.moveTo(1158,ARENA.groundY-28);
ctx.lineTo(1158+Math.sin(pa)*58,ARENA.groundY-28-Math.cos(pa)*58);
ctx.stroke();
ctx.fillStyle=GOLD;
ctx.beginPath();
ctx.arc(1158+Math.sin(pa)*58,ARENA.groundY-28-Math.cos(pa)*58,6,0,Math.PI*2);
ctx.fill();
ctx.strokeStyle='#22222a';
ctx.lineWidth=6;
ctx.beginPath();
ctx.moveTo(150,ARENA.groundY);
ctx.lineTo(150,ARENA.groundY-150);
ctx.stroke();
ctx.save();
ctx.translate(150,ARENA.groundY-168);
ctx.rotate(-0.10);
ctx.fillStyle='#f4efe2';
ctx.fillRect(-52,-40,104,80);
ctx.strokeStyle='rgba(30, 30, 40, 0.65)';
ctx.lineWidth=1.6;
for(let r=0;r<4;r+=1){
ctx.beginPath();
ctx.moveTo(-42,-24+r*16);
ctx.lineTo(42,-24+r*16);
ctx.stroke();
}
ctx.fillStyle='#26221c';
for(const[nx,ny]of[[-30,-24],[-8,-16],[16,-24],[30,-8],[-18,-2]]){
ctx.beginPath();
ctx.arc(nx,ny,3.4,0,Math.PI*2);
ctx.fill();
}
ctx.restore();
plantP(ctx,52,ARENA.groundY,1.15,'#10131a','#14161c');
}
export function drawStage(ctx,t,withRuler=true){
if(currentStage==='window')drawRainWindow(ctx,t);
else if(currentStage==='drafting')drawDrafting(ctx,t);
else if(currentStage==='shelf')drawShelf(ctx,t);
else if(currentStage==='kitchen')drawKitchen(ctx,t);
else if(currentStage==='class')drawClassroom(ctx,t);
else if(currentStage==='piano')drawPiano(ctx,t);
else drawNightDesk(ctx,t);
if(withRuler&&currentStage!=='piano')drawRuler(ctx);
luxe(ctx,currentStage==='piano'?'rgba(200, 212, 255, 0.14)':currentStage==='window'?'rgba(210, 235, 255, 0.12)':currentStage==='drafting'?'rgba(170, 210, 255, 0.12)':currentStage==='kitchen'?'rgba(255, 240, 200, 0.13)':currentStage==='class'?'rgba(255, 225, 170, 0.12)':currentStage==='shelf'?'rgba(255, 205, 130, 0.17)':'rgba(255, 214, 150, 0.16)',t);
ctx.fillStyle=currentStage==='window'?'rgba(38, 30, 16, 0.35)':'rgba(255, 200, 120, 0.20)';
ctx.font='900 19px system-ui, sans-serif';
ctx.textAlign='center';
ctx.textBaseline='middle';
ctx.fillText('PAPER CLASH',ARENA.width/2,ARENA.groundY+56);
}
function poseFor(f){
const t=f.stateT;
const p={
lean:0.04,squash:0,extend:0,guard:false,crumple:0,spin:0,
lying:false,wingUp:0,hop:0,kind:null,slot:null,
};
switch(f.state){
case 'walk':
p.lean=0.1;
break;
case 'crouch':
p.squash=0.3;
p.lean=0.18;
break;
case 'block':
p.guard=true;
p.squash=0.16;
p.lean=-0.08;
break;
case 'blockstun':
p.guard=true;
p.squash=0.2;
p.lean=-0.16;
break;
case 'jump':
p.lean=0.08;
p.wingUp=1;
break;
case 'attack':{
const m=f.move;
if(!m)break;
p.slot=m.kind;
p.kind=m.def.kind||m.kind;
if(t<m.def.startup)p.extend=-0.3*(1-t/Math.max(1,m.def.startup));
else if(t<m.def.startup+m.def.active)p.extend=1;
else p.extend=0.35;
if(p.kind==='slam'){p.squash=0.22;p.lean=0.3;}
if(p.kind==='multi')p.spin=Math.min(1,t/Math.max(1,m.def.startup+m.def.active))*Math.PI*2;
if(m.kind==='low')p.squash=0.34;
if(m.kind==='throw')p.lean=0.24;
break;
}
case 'hit':
p.lean=-0.3;
p.wingUp=0.4;
break;
case 'crumpled':
p.crumple=1;
break;
case 'ko':
p.ball=true;
break;
case 'win':
p.hop=Math.abs(Math.sin(t*0.18))*10;
p.wingUp=1;
break;
case 'dash':
p.lean=0.38;
break;
default:
break;
}
return p;
}
function drawFan(ctx,f,H,flash){
const def=f.def;
const fresh=f.parryT<=8;
const worn=1-f.crease/100;
const px=H*0.30;
const py=-H*0.58;
const len=H*(0.52-worn*0.08);
const blades=7;
ctx.save();
ctx.translate(px,py);
ctx.rotate(-0.12+worn*0.15);
for(let i=0;i<blades;i+=1){
const a0=-1.25+(i/blades)*1.85;
const a1=-1.25+((i+1)/blades)*1.85;
const mid=(a0+a1)/2;
const tip=[Math.cos(mid)*len,Math.sin(mid)*len];
const fill=flash?W:i%2===0?def.paper:def.color;
facet(ctx,[[0,0],[Math.cos(a0)*len*0.94,Math.sin(a0)*len*0.94],tip,[Math.cos(a1)*len*0.94,Math.sin(a1)*len*0.94]],fill,flash);
}
ctx.strokeStyle=fresh&&!flash?GOLD:def.dark;
ctx.lineWidth=fresh?3.4:2;
ctx.beginPath();
ctx.arc(0,0,len,-1.25,0.6);
ctx.stroke();
ctx.fillStyle=def.dark;
ctx.beginPath();
ctx.arc(0,0,6,0,Math.PI*2);
ctx.fill();
ctx.restore();
if(fresh&&!flash){
ctx.strokeStyle='rgba(255, 217, 74, 0.8)';
ctx.lineWidth=2;
ctx.beginPath();
ctx.arc(px,py,len+8+Math.sin(f.stateT*0.6)*2,-1.1,0.45);
ctx.stroke();
}
}
function drawCrane(ctx,f,p,flash){
const def=f.def;
const H=def.height;
const s=H/160;
const C=def.color;const D=def.dark;const A=def.accent;const P=def.paper;
const wp=f.walkPhase||0;
const legSwing=f.state==='walk'?Math.sin(wp)*10*s:0;
facet(ctx,[[-3*s,-62*s],[4*s,-62*s],[8*s-legSwing,0],[-2*s-legSwing,0]],D,flash);
facet(ctx,[[0,-62*s],[7*s,-62*s],[14*s+legSwing,0],[4*s+legSwing,0]],C,flash);
for(let i=0;i<3;i+=1){
const a=-0.5-i*0.28;
facet(ctx,[[-14*s,-104*s],[-14*s-Math.cos(a)*52*s,-104*s+Math.sin(a)*52*s-14*s],[-6*s,-88*s]],i%2?P:A,flash);
}
facet(ctx,[[-26*s,-102*s],[6*s,-128*s],[34*s,-100*s],[4*s,-88*s]],P,flash);
facet(ctx,[[-26*s,-102*s],[4*s,-88*s],[34*s,-100*s],[2*s,-62*s]],C,flash);
crease(ctx,-26*s,-102*s,34*s,-100*s,flash);
const wingA=p.wingUp?-2.2:p.extend>0.5&&(p.slot==='light'||p.slot==='special'||p.slot==='super')?-0.4:-0.9+Math.sin(f.stateT*0.05)*0.05;
ctx.save();
ctx.translate(0,-108*s);
ctx.rotate(wingA+(p.spin?Math.sin(p.spin)*0.6:0));
facet(ctx,[[0,0],[-58*s,12*s],[-16*s,30*s]],C,flash);
facet(ctx,[[0,0],[-16*s,30*s],[8*s,12*s]],P,flash);
crease(ctx,0,0,-40*s,18*s,flash);
ctx.restore();
const peck=Math.max(0,p.extend)*(p.slot==='light'||p.slot==='heavy'||p.slot==='airHeavy'||p.slot==='throw'?1:0.25);
const neckTop=[30*s+peck*16*s,-136*s];
facet(ctx,[[16*s,-112*s],neckTop,[38*s,-104*s],[26*s,-96*s]],P,flash);
facet(ctx,[neckTop,[neckTop[0]+16*s,neckTop[1]+4*s],[neckTop[0]+8*s,neckTop[1]+14*s]],C,flash);
const beakLen=(34+peck*30)*s;
facet(ctx,[[neckTop[0]+12*s,neckTop[1]+3*s],[neckTop[0]+12*s+beakLen,neckTop[1]+8*s],[neckTop[0]+10*s,neckTop[1]+11*s]],A,flash);
ctx.fillStyle='#1a1a1a';
ctx.beginPath();
ctx.arc(neckTop[0]+8*s,neckTop[1]+6*s,2.6*s,0,Math.PI*2);
ctx.fill();
facet(ctx,[[neckTop[0]-2*s,neckTop[1]-2*s],[neckTop[0]-14*s,neckTop[1]-12*s],[neckTop[0]+6*s,neckTop[1]-4*s]],A,flash);
}
function drawBull(ctx,f,p,flash){
const def=f.def;
const H=def.height;
const s=H/172;
const C=def.color;const D=def.dark;const A=def.accent;const P=def.paper;
const wp=f.walkPhase||0;
const legSwing=f.state==='walk'?Math.sin(wp)*7*s:0;
const charge=Math.max(0,p.extend)*(p.slot==='heavy'||p.slot==='dash'||p.slot==='super'?1:0.2);
const headDrop=charge*14*s+(p.kind==='slam'?10*s:0);
facet(ctx,[[-38*s,-58*s],[-18*s,-58*s],[-16*s-legSwing,0],[-36*s-legSwing,0]],D,flash);
facet(ctx,[[26*s,-58*s],[46*s,-58*s],[48*s+legSwing,0],[28*s+legSwing,0]],D,flash);
facet(ctx,[[-50*s,-108*s],[-72*s,-70*s],[-56*s,-66*s]],D,flash);
facet(ctx,[[-72*s,-70*s],[-78*s,-52*s],[-64*s,-54*s]],A,flash);
facet(ctx,[[-52*s,-58*s],[52*s,-58*s],[42*s,-122*s],[-44*s,-122*s]],C,flash);
facet(ctx,[[-44*s,-122*s],[42*s,-122*s],[30*s,-140*s],[-30*s,-140*s]],P,flash);
facet(ctx,[[-20*s,-58*s],[16*s,-58*s],[10*s,-104*s],[-14*s,-104*s]],P,flash);
crease(ctx,-44*s,-122*s,42*s,-60*s,flash);
crease(ctx,-50*s,-80*s,50*s,-96*s,flash);
facet(ctx,[[8*s,-140*s],[40*s,-140*s],[26*s,-156*s]],D,flash);
const hx=40*s+charge*16*s;
const hy=-128*s+headDrop;
facet(ctx,[[hx-26*s,hy-20*s],[hx+24*s,hy-14*s],[hx+20*s,hy+22*s],[hx-20*s,hy+24*s]],C,flash);
facet(ctx,[[hx+2*s,hy+8*s],[hx+22*s,hy+12*s],[hx+18*s,hy+24*s],[hx,hy+24*s]],P,flash);
facet(ctx,[[hx-22*s,hy-16*s],[hx-34*s,hy-48*s],[hx-6*s,hy-26*s]],P,flash);
facet(ctx,[[hx+16*s,hy-18*s],[hx+30*s,hy-50*s],[hx+26*s,hy-14*s]],P,flash);
ctx.strokeStyle=flash?W:A;
ctx.lineWidth=3.4*s;
ctx.beginPath();
ctx.arc(hx+12*s,hy+26*s,6*s,0,Math.PI*2);
ctx.stroke();
ctx.fillStyle='#14100c';
ctx.beginPath();
ctx.arc(hx+10*s,hy-2*s,3*s,0,Math.PI*2);
ctx.fill();
}
function drawFox(ctx,f,p,flash){
const def=f.def;
const H=def.height;
const s=H/150;
const C=def.color;const D=def.dark;const A=def.accent;const P=def.paper;
const wp=f.walkPhase||0;
const legSwing=f.state==='walk'?Math.sin(wp)*9*s:0;
const sway=Math.sin(f.stateT*0.09)*4*s;
facet(ctx,[[-24*s,-52*s],[-14*s,-52*s],[-12*s-legSwing,0],[-22*s-legSwing,0]],D,flash);
facet(ctx,[[18*s,-52*s],[28*s,-52*s],[32*s+legSwing,0],[22*s+legSwing,0]],C,flash);
const tailSweep=Math.max(0,p.extend)*(p.slot==='heavy'||p.slot==='low'?1:0);
for(let i=0;i<5;i+=1){
const a=-0.4-i*0.24+sway*0.004-tailSweep*0.9;
const len=(58-Math.abs(i-2)*6)*s;
facet(ctx,[[-26*s,-88*s],[-26*s-Math.cos(a)*len,-88*s+Math.sin(a)*len-10*s],[-16*s,-70*s]],i%2?P:C,flash);
}
facet(ctx,[[-30*s,-84*s],[8*s,-106*s],[36*s,-82*s],[2*s,-66*s]],C,flash);
facet(ctx,[[-30*s,-84*s],[2*s,-66*s],[36*s,-82*s],[4*s,-50*s]],P,flash);
crease(ctx,-30*s,-84*s,36*s,-82*s,flash);
const hx=34*s+Math.max(0,p.extend)*(p.slot==='dash'?12*s:3*s);
const hy=-102*s;
facet(ctx,[[hx-14*s,hy-12*s],[hx+10*s,hy-14*s],[hx+30*s,hy+2*s],[hx+6*s,hy+12*s],[hx-12*s,hy+8*s]],C,flash);
facet(ctx,[[hx+12*s,hy-2*s],[hx+30*s,hy+2*s],[hx+8*s,hy+10*s]],P,flash);
facet(ctx,[[hx-12*s,hy-10*s],[hx-16*s,hy-40*s],[hx+0*s,hy-16*s]],C,flash);
facet(ctx,[[hx+2*s,hy-13*s],[hx+8*s,hy-42*s],[hx+14*s,hy-12*s]],C,flash);
facet(ctx,[[hx-11*s,hy-14*s],[hx-13*s,hy-32*s],[hx-4*s,hy-16*s]],P,flash);
facet(ctx,[[hx+5*s,hy-15*s],[hx+8*s,hy-34*s],[hx+12*s,hy-14*s]],P,flash);
ctx.fillStyle='#1a1a1a';
ctx.beginPath();
ctx.arc(hx+6*s,hy,2.8*s,0,Math.PI*2);
ctx.fill();
if(p.kind==='projectile'&&p.extend>0){
const sx=hx+26*s;
const sy=hy+26*s;
ctx.save();
ctx.translate(sx,sy);
ctx.rotate(f.stateT*0.5);
ctx.fillStyle=flash?W:P;
for(let i=0;i<4;i+=1){
ctx.rotate(Math.PI/2);
ctx.beginPath();
ctx.moveTo(0,0);
ctx.lineTo(13*s,-4*s);
ctx.lineTo(4*s,6*s);
ctx.closePath();
ctx.fill();
}
ctx.fillStyle=A;
ctx.beginPath();
ctx.arc(0,0,3.4*s,0,Math.PI*2);
ctx.fill();
ctx.restore();
}
}
function drawFrog(ctx,f,p,flash){
const def=f.def;
const H=def.height;
const s=H/138;
const C=def.color;const D=def.dark;const A=def.accent;const P=def.paper;
const air=!f.grounded;
const kick=Math.max(0,p.extend)*(p.slot==='heavy'||p.kind==='dive'?1:0.2);
const hindTop=air||kick>0.4?-34*s:-58*s;
facet(ctx,[[-34*s,-52*s],[-58*s,hindTop+16*s],[-30*s,hindTop+30*s]],D,flash);
facet(ctx,[[-30*s,hindTop+30*s],[-52*s,hindTop+14*s],[-14*s+kick*30*s,-2]],D,flash);
facet(ctx,[[30*s,-52*s],[54*s,hindTop+16*s],[28*s,hindTop+30*s]],C,flash);
facet(ctx,[[28*s,hindTop+30*s],[50*s,hindTop+14*s],[20*s+kick*44*s,-4-kick*18*s]],C,flash);
facet(ctx,[[-44*s,-30*s],[-40*s,-84*s],[0,-100*s],[40*s,-84*s],[44*s,-30*s],[20*s,-16*s],[-20*s,-16*s]],C,flash);
facet(ctx,[[-24*s,-24*s],[-18*s,-66*s],[0,-74*s],[18*s,-66*s],[24*s,-24*s],[0,-14*s]],P,flash);
crease(ctx,-40*s,-84*s,40*s,-84*s,flash);
crease(ctx,0,-100*s,0,-16*s,flash);
facet(ctx,[[-30*s,-56*s],[-40*s,-12*s],[-24*s,-16*s]],D,flash);
facet(ctx,[[30*s,-56*s],[42*s+kick*20*s,-14*s],[26*s,-16*s]],C,flash);
facet(ctx,[[-38*s,-84*s],[38*s,-84*s],[30*s,-100*s],[-30*s,-100*s]],D,flash);
for(const ex of[-20*s,20*s]){
facet(ctx,[[ex-10*s,-98*s],[ex,-122*s],[ex+10*s,-98*s]],C,flash);
ctx.fillStyle=flash?W:W;
ctx.beginPath();
ctx.arc(ex,-118*s,8*s,0,Math.PI*2);
ctx.fill();
ctx.fillStyle='#14100c';
ctx.beginPath();
ctx.arc(ex+2.5*s,-118*s,3.6*s,0,Math.PI*2);
ctx.fill();
}
ctx.strokeStyle='rgba(20, 60, 40, 0.6)';
ctx.lineWidth=2;
ctx.beginPath();
ctx.arc(6*s,-86*s,16*s,0.25,1.15);
ctx.stroke();
if(p.extend>0.3){
facet(ctx,[[-8*s,-78*s],[16*s,-78*s],[4*s,-62*s]],A,flash);
}
}
function drawButterfly(ctx,f,p,flash){
const def=f.def;
const s=def.height/148;
const C=def.color;const D=def.dark;const A=def.accent;const P=def.paper;
const flap=Math.sin(f.stateT*0.12)*0.08+(p.wingUp?-0.4:0);
const ext=Math.max(0,p.extend)*(p.slot==='light'||p.slot==='heavy'?1:0.3);
facet(ctx,[[-4*s,-46*s],[3*s,-46*s],[6*s,0],[-3*s,0]],D,flash);
facet(ctx,[[2*s,-46*s],[9*s,-46*s],[16*s,0],[7*s,0]],C,flash);
ctx.save();
ctx.translate(-2*s,-102*s);
ctx.rotate(-0.75+flap);
facet(ctx,[[0,0],[-50*s,-30*s],[-56*s,4*s],[-15*s,15*s]],D,flash);
facet(ctx,[[0,0],[-15*s,15*s],[-28*s,32*s],[-5*s,28*s]],P,flash);
ctx.restore();
ctx.save();
ctx.translate(2*s,-98*s);
ctx.rotate(-0.45+flap*0.7+ext*0.35);
facet(ctx,[[0,0],[-62*s,-38*s],[-68*s,8*s],[-17*s,21*s]],C,flash);
facet(ctx,[[0,0],[-17*s,21*s],[-34*s,42*s],[-7*s,36*s]],A,flash);
crease(ctx,0,0,-54*s,-12*s,flash);
ctx.restore();
facet(ctx,[[-8*s,-106*s],[10*s,-108*s],[12*s,-50*s],[-6*s,-48*s]],P,flash);
facet(ctx,[[2*s,-106*s],[10*s,-108*s],[12*s,-50*s],[3*s,-50*s]],C,flash);
facet(ctx,[[-4*s,-108*s],[14*s,-110*s],[16*s,-126*s],[-2*s,-126*s]],C,flash);
ctx.strokeStyle=flash?W:D;
ctx.lineWidth=2*s;
for(const sgn of[-1,1]){
ctx.beginPath();
ctx.moveTo((6+sgn*4)*s,-126*s);
ctx.quadraticCurveTo((6+sgn*16)*s,-144*s,(6+sgn*22)*s,-136*s);
ctx.stroke();
ctx.fillStyle=A;
ctx.beginPath();
ctx.arc((6+sgn*22)*s,-136*s,3*s,0,Math.PI*2);
ctx.fill();
}
ctx.fillStyle='#1a1a1a';
ctx.beginPath();
ctx.arc(10*s,-117*s,2.6*s,0,Math.PI*2);
ctx.fill();
if(ext>0.2)facet(ctx,[[8*s,-94*s],[(8+ext*46)*s,-86*s],[10*s,-76*s]],A,flash);
}
function drawMantis(ctx,f,p,flash){
const def=f.def;
const s=def.height/164;
const C=def.color;const D=def.dark;const A=def.accent;const P=def.paper;
const sw=Math.max(0,p.extend);
const wp=f.walkPhase||0;
const legSwing=f.state==='walk'?Math.sin(wp)*8*s:0;
facet(ctx,[[-6*s,-56*s],[2*s,-56*s],[-14*s-legSwing,0],[-22*s-legSwing,0]],D,flash);
facet(ctx,[[4*s,-56*s],[12*s,-56*s],[20*s+legSwing,0],[12*s+legSwing,0]],C,flash);
facet(ctx,[[-8*s,-66*s],[-36*s,-104*s],[-28*s,-58*s],[-6*s,-52*s]],D,flash);
facet(ctx,[[-30*s,-92*s],[-44*s,-112*s],[-34*s,-80*s]],A,flash);
facet(ctx,[[-7*s,-116*s],[9*s,-118*s],[11*s,-56*s],[-5*s,-54*s]],P,flash);
facet(ctx,[[2*s,-116*s],[9*s,-118*s],[11*s,-56*s],[3*s,-56*s]],C,flash);
crease(ctx,-7*s,-116*s,11*s,-56*s,flash);
for(const arm of[0,1]){
const back=arm===1;
const shX=(back?0:6)*s;
const shY=(back?-104:-108)*s;
const foldA=-2.15+sw*(back?1.45:1.8);
facet(ctx,[[shX-3*s,shY],[shX+5*s,shY+2*s],[shX+10*s,shY+24*s],[shX+2*s,shY+24*s]],back?D:C,flash);
ctx.save();
ctx.translate(shX+6*s,shY+24*s);
ctx.rotate(foldA);
facet(ctx,[[0,0],[46*s,-5*s],[50*s,3*s],[2*s,7*s]],back?C:A,flash);
facet(ctx,[[40*s,-4*s],[54*s,1*s],[42*s,5*s]],P,flash);
ctx.restore();
}
facet(ctx,[[-4*s,-118*s],[16*s,-116*s],[8*s,-140*s],[-2*s,-136*s]],C,flash);
ctx.fillStyle='#14100c';
ctx.beginPath();
ctx.arc(2*s,-126*s,3*s,0,Math.PI*2);
ctx.arc(11*s,-125*s,3*s,0,Math.PI*2);
ctx.fill();
ctx.strokeStyle=flash?W:D;
ctx.lineWidth=1.8*s;
ctx.beginPath();
ctx.moveTo(0,-138*s);ctx.lineTo(-8*s,-152*s);
ctx.moveTo(8*s,-139*s);ctx.lineTo(12*s,-154*s);
ctx.stroke();
}
function drawBat(ctx,f,p,flash){
const def=f.def;
const s=def.height/144;
const C=def.color;const D=def.dark;const A=def.accent;const P=def.paper;
const spread=p.wingUp?0.35:0.05+Math.sin(f.stateT*0.06)*0.04;
const ext=Math.max(0,p.extend)*(p.slot==='heavy'||p.kind==='dive'?1:0.3);
facet(ctx,[[-3*s,-44*s],[4*s,-44*s],[2*s,0],[-5*s,0]],D,flash);
facet(ctx,[[5*s,-44*s],[12*s,-44*s],[18*s,0],[10*s,0]],C,flash);
for(const sgn of[-1,1]){
ctx.save();
ctx.translate(sgn*4*s,-92*s);
ctx.rotate(sgn*(-0.25-spread*0.4));
const col=sgn<0?D:C;
facet(ctx,[[0,0],[sgn*58*s,-26*s],[sgn*62*s,8*s],[sgn*40*s,2*s],[sgn*34*s,18*s],[sgn*16*s,6*s]],col,flash);
facet(ctx,[[0,0],[sgn*30*s,-12*s],[sgn*34*s,10*s],[sgn*8*s,12*s]],sgn<0?C:P,flash);
ctx.restore();
}
facet(ctx,[[-13*s,-100*s],[15*s,-102*s],[13*s,-48*s],[-11*s,-46*s]],P,flash);
facet(ctx,[[1*s,-100*s],[15*s,-102*s],[13*s,-48*s],[2*s,-48*s]],C,flash);
crease(ctx,-13*s,-100*s,13*s,-48*s,flash);
facet(ctx,[[-11*s,-102*s],[13*s,-104*s],[11*s,-120*s],[-9*s,-120*s]],C,flash);
facet(ctx,[[-10*s,-118*s],[-16*s,-140*s],[-3*s,-122*s]],C,flash);
facet(ctx,[[10*s,-119*s],[14*s,-141*s],[3*s,-122*s]],C,flash);
facet(ctx,[[-8*s,-132*s],[-12*s,-138*s],[-6*s,-134*s]],P,flash);
facet(ctx,[[9*s,-133*s],[12*s,-139*s],[5*s,-134*s]],P,flash);
ctx.fillStyle='#ff5a3c';
ctx.beginPath();
ctx.arc(-3*s,-111*s,2.6*s,0,Math.PI*2);
ctx.arc(6*s,-111*s,2.6*s,0,Math.PI*2);
ctx.fill();
facet(ctx,[[-1*s,-102*s],[5*s,-102*s],[2*s,-94*s]],W,flash);
if(ext>0.2)facet(ctx,[[10*s,-70*s],[(10+ext*40)*s,-62*s],[12*s,-54*s]],A,flash);
}
function drawCrab(ctx,f,p,flash){
const def=f.def;
const s=def.height/146;
const C=def.color;const D=def.dark;const A=def.accent;const P=def.paper;
const wp=f.walkPhase||0;
const legSwing=f.state==='walk'?Math.sin(wp)*6*s:0;
for(const sgn of[-1,1]){
for(let i=0;i<3;i+=1){
const lx=sgn*(18+i*13)*s;
facet(ctx,[[lx-4*s,-34*s],[lx+4*s,-34*s],[lx+sgn*16*s+legSwing*(i-1),0],[lx+sgn*8*s+legSwing*(i-1),0]],i%2?C:D,flash);
}
}
facet(ctx,[[-52*s,-60*s],[52*s,-60*s],[40*s,-94*s],[-40*s,-94*s]],C,flash);
facet(ctx,[[-40*s,-94*s],[40*s,-94*s],[24*s,-108*s],[-24*s,-108*s]],P,flash);
facet(ctx,[[-52*s,-60*s],[52*s,-60*s],[48*s,-50*s],[-48*s,-50*s]],D,flash);
crease(ctx,-40*s,-94*s,40*s,-62*s,flash);
crease(ctx,0,-108*s,0,-60*s,flash);
for(const sgn of[-1,1]){
ctx.strokeStyle=flash?W:D;
ctx.lineWidth=3*s;
ctx.beginPath();
ctx.moveTo(sgn*10*s,-104*s);
ctx.lineTo(sgn*14*s,-122*s);
ctx.stroke();
ctx.fillStyle='#14100c';
ctx.beginPath();
ctx.arc(sgn*14*s,-124*s,4*s,0,Math.PI*2);
ctx.fill();
ctx.fillStyle=W;
ctx.beginPath();
ctx.arc(sgn*14*s+1.4*s,-125.4*s,1.5*s,0,Math.PI*2);
ctx.fill();
}
const open=0.25+Math.max(0,p.extend)*(p.slot==='throw'||p.slot==='heavy'?0.75:0.25);
facet(ctx,[[30*s,-58*s],[44*s,-62*s],[52*s,-44*s],[38*s,-38*s]],D,flash);
ctx.save();
ctx.translate(48*s,-48*s);
ctx.rotate(-open);
facet(ctx,[[0,0],[26*s,-12*s],[30*s,-2*s],[4*s,4*s]],C,flash);
ctx.restore();
ctx.save();
ctx.translate(48*s,-48*s);
ctx.rotate(open*0.8);
facet(ctx,[[0,0],[24*s,10*s],[28*s,2*s],[4*s,-3*s]],P,flash);
ctx.restore();
facet(ctx,[[-32*s,-56*s],[-44*s,-58*s],[-50*s,-44*s],[-38*s,-40*s]],D,flash);
facet(ctx,[[-48*s,-48*s],[-62*s,-56*s],[-58*s,-40*s],[-46*s,-40*s]],C,flash);
}
function drawTurtle(ctx,f,p,flash){
const def=f.def;
const s=def.height/140;
const C=def.color;const D=def.dark;const A=def.accent;const P=def.paper;
for(const sgn of[-1,1]){
facet(ctx,[[sgn*30*s-8*s,-26*s],[sgn*30*s+8*s,-26*s],[sgn*34*s+6*s,0],[sgn*34*s-8*s,0]],D,flash);
facet(ctx,[[sgn*8*s-7*s,-24*s],[sgn*8*s+7*s,-24*s],[sgn*10*s+5*s,0],[sgn*10*s-7*s,0]],C,flash);
}
facet(ctx,[[-58*s,-52*s],[58*s,-52*s],[44*s,-100*s],[-44*s,-100*s]],C,flash);
facet(ctx,[[-44*s,-100*s],[44*s,-100*s],[26*s,-116*s],[-26*s,-116*s]],P,flash);
facet(ctx,[[-58*s,-52*s],[58*s,-52*s],[56*s,-42*s],[-56*s,-42*s]],A,flash);
facet(ctx,[[-24*s,-100*s],[0,-104*s],[-2*s,-56*s],[-24*s,-56*s]],P,flash);
facet(ctx,[[24*s,-100*s],[2*s,-56*s],[0,-104*s]],D,flash);
crease(ctx,-44*s,-100*s,44*s,-54*s,flash);
crease(ctx,-26*s,-116*s,26*s,-116*s,flash);
const retract=p.guard?-12*s:0;
const hx=52*s+retract+Math.max(0,p.extend)*(p.slot==='light'?10*s:0);
facet(ctx,[[hx-14*s,-66*s],[hx+10*s,-68*s],[hx+12*s,-52*s],[hx-10*s,-50*s]],P,flash);
facet(ctx,[[hx+2*s,-68*s],[hx+12*s,-74*s],[hx+13*s,-66*s]],A,flash);
ctx.fillStyle='#14100c';
ctx.beginPath();
ctx.arc(hx+5*s,-60*s,2.6*s,0,Math.PI*2);
ctx.fill();
facet(ctx,[[-56*s,-56*s],[-68*s,-50*s],[-58*s,-44*s]],D,flash);
}
function drawBeetle(ctx,f,p,flash){
const def=f.def;
const s=def.height/168;
const C=def.color;const D=def.dark;const A=def.accent;const P=def.paper;
const wp=f.walkPhase||0;
const legSwing=f.state==='walk'?Math.sin(wp)*7*s:0;
for(const sgn of[-1,1]){
for(let i=0;i<3;i+=1){
const lx=sgn*(10+i*14)*s;
facet(ctx,[[lx-4*s,-40*s],[lx+4*s,-40*s],[lx+sgn*12*s+legSwing*(i-1),0],[lx+sgn*4*s+legSwing*(i-1),0]],i%2?D:C,flash);
}
}
const charge=Math.max(0,p.extend)*(p.slot==='heavy'||p.slot==='dash'||p.slot==='super'?1:0.2);
facet(ctx,[[-42*s,-104*s],[34*s,-108*s],[46*s,-52*s],[-38*s,-48*s]],C,flash);
facet(ctx,[[-42*s,-104*s],[-6*s,-112*s],[-4*s,-50*s],[-38*s,-48*s]],P,flash);
facet(ctx,[[30*s,-108*s],[46*s,-52*s],[12*s,-50*s]],D,flash);
crease(ctx,-5*s,-112*s,-4*s,-50*s,flash);
crease(ctx,-42*s,-104*s,40*s,-70*s,flash);
const hx=36*s+charge*10*s;
const hy=-96*s+charge*6*s;
facet(ctx,[[hx-16*s,hy-14*s],[hx+14*s,hy-12*s],[hx+12*s,hy+14*s],[hx-14*s,hy+16*s]],D,flash);
ctx.save();
ctx.translate(hx+8*s,hy-10*s);
ctx.rotate(-0.5-charge*0.15);
facet(ctx,[[0,0],[44*s,-16*s],[46*s,-6*s],[4*s,4*s]],A,flash);
facet(ctx,[[36*s,-13*s],[52*s,-30*s],[46*s,-8*s]],P,flash);
facet(ctx,[[36*s,-11*s],[56*s,-12*s],[45*s,-4*s]],P,flash);
ctx.restore();
ctx.fillStyle='#14100c';
ctx.beginPath();
ctx.arc(hx+4*s,hy-2*s,3*s,0,Math.PI*2);
ctx.fill();
facet(ctx,[[hx-12*s,hy+10*s],[hx+2*s,hy+18*s],[hx-8*s,hy+20*s]],A,flash);
}
function drawPattern(ctx,f,flash){
const pat=f.pattern||0;
if(!pat||flash)return;
const def=f.def;
const H=def.height;
const Wd=def.width*0.95;
ctx.save();
ctx.beginPath();
ctx.rect(-Wd,-H*1.04,Wd*2,H*1.04);
ctx.clip();
ctx.globalAlpha=0.13;
ctx.strokeStyle=def.dark;
ctx.fillStyle=def.dark;
ctx.lineWidth=1.1;
if(pat===1){
for(let gx=-Wd;gx<=Wd;gx+=13){ctx.beginPath();ctx.moveTo(gx,-H);ctx.lineTo(gx,0);ctx.stroke();}
for(let gy=-H;gy<0;gy+=13){ctx.beginPath();ctx.moveTo(-Wd,gy);ctx.lineTo(Wd,gy);ctx.stroke();}
}else if(pat===2){
for(let ry=0;ry<10;ry+=1){
for(let rx=0;rx<8;rx+=1){
ctx.beginPath();
ctx.arc(-Wd+8+rx*15+(ry%2)*7,-H+12+ry*15,2.2,0,Math.PI*2);
ctx.fill();
}
}
}else if(pat===3){
for(let gx=-H;gx<Wd+H;gx+=14){ctx.beginPath();ctx.moveTo(gx-H,0);ctx.lineTo(gx,-H);ctx.stroke();}
}else if(pat===4){
for(const b of[[-Wd*0.45,-H*0.72],[Wd*0.4,-H*0.5],[0,-H*0.26]]){
for(let k=0;k<5;k+=1){
const a=(k/5)*Math.PI*2;
ctx.beginPath();
ctx.arc(b[0]+Math.cos(a)*6,b[1]+Math.sin(a)*6,4.4,0,Math.PI*2);
ctx.fill();
}
ctx.beginPath();
ctx.arc(b[0],b[1],2.6,0,Math.PI*2);
ctx.fill();
}
}
ctx.restore();
}
function drawOwl(ctx,f,p,flash){
const def=f.def;const H=def.height;const s=H/150;
const C=def.color;const D=def.dark;const A=def.accent;const P=def.paper;
const ext=Math.max(0,p.extend);
facet(ctx,[[-30*s,-46*s],[-52*s,-16*s],[-24*s,-10*s]],D,flash);
facet(ctx,[[30*s,-46*s],[52*s,-16*s],[24*s,-10*s]],D,flash);
facet(ctx,[[-40*s,-96*s],[0,-118*s],[40*s,-96*s],[44*s,-34*s],[0,-16*s],[-44*s,-34*s]],C,flash);
facet(ctx,[[-26*s,-88*s],[0,-100*s],[26*s,-88*s],[22*s,-44*s],[0,-30*s],[-22*s,-44*s]],P,flash);
crease(ctx,0,-118*s,0,-16*s,flash);
facet(ctx,[[-38*s,-104*s],[-30*s,-136*s],[-14*s,-110*s]],D,flash);
facet(ctx,[[38*s,-104*s],[30*s,-136*s],[14*s,-110*s]],D,flash);
for(const ex of[-15*s,15*s]){
ctx.fillStyle=W;ctx.beginPath();ctx.arc(ex,-92*s,10*s,0,Math.PI*2);ctx.fill();
ctx.fillStyle='#14100c';ctx.beginPath();ctx.arc(ex+2*s,-92*s,5*s,0,Math.PI*2);ctx.fill();
}
facet(ctx,[[-5*s,-80*s],[6*s,-74*s],[-4*s,-68*s]],A,flash);
facet(ctx,[[34*s,-70*s],[58*s+ext*46*s,-58*s],[36*s,-38*s]],C,flash);
facet(ctx,[[-34*s,-70*s],[-52*s,-54*s],[-36*s,-38*s]],D,flash);
}
function drawDragon(ctx,f,p,flash){
const def=f.def;const H=def.height;const s=H/160;
const C=def.color;const D=def.dark;const A=def.accent;const P=def.paper;
const ext=Math.max(0,p.extend);
facet(ctx,[[-36*s,-40*s],[-72*s,-22*s],[-64*s,-4*s],[-30*s,-14*s]],D,flash);
facet(ctx,[[-38*s,-58*s],[0,-84*s],[40*s,-58*s],[34*s,-12*s],[0,-4*s],[-34*s,-12*s]],C,flash);
facet(ctx,[[-22*s,-52*s],[0,-66*s],[22*s,-52*s],[18*s,-20*s],[0,-12*s],[-18*s,-20*s]],P,flash);
crease(ctx,0,-84*s,0,-4*s,flash);
facet(ctx,[[-6*s,-84*s],[10*s,-128*s],[30*s,-122*s],[26*s,-84*s],[8*s,-76*s]],C,flash);
facet(ctx,[[12*s,-124*s],[4*s,-146*s],[20*s,-132*s]],A,flash);
facet(ctx,[[24*s,-120*s],[34*s,-140*s],[32*s,-116*s]],A,flash);
facet(ctx,[[16*s,-106*s],[30*s+ext*40*s,-100*s],[16*s,-92*s]],A,flash);
ctx.fillStyle='#14100c';ctx.beginPath();ctx.arc(14*s,-112*s,3.4*s,0,Math.PI*2);ctx.fill();
facet(ctx,[[-30*s,-70*s],[-58*s,-96*s],[-16*s,-88*s]],D,flash);
facet(ctx,[[30*s,-64*s],[52*s+ext*30*s,-52*s],[30*s,-38*s]],C,flash);
}
function drawBody(ctx,f,p,flash){
const id=f.def.id;
if(id==='hane')drawCrane(ctx,f,p,flash);
else if(id==='tsuno')drawBull(ctx,f,p,flash);
else if(id==='inari')drawFox(ctx,f,p,flash);
else if(id==='cho')drawButterfly(ctx,f,p,flash);
else if(id==='kamakiri')drawMantis(ctx,f,p,flash);
else if(id==='komori')drawBat(ctx,f,p,flash);
else if(id==='kani')drawCrab(ctx,f,p,flash);
else if(id==='kame')drawTurtle(ctx,f,p,flash);
else if(id==='kabuto')drawBeetle(ctx,f,p,flash);
else if(id==='moriko')drawOwl(ctx,f,p,flash);
else if(id==='ryu')drawDragon(ctx,f,p,flash);
else drawFrog(ctx,f,p,flash);
drawPattern(ctx,f,flash);
}
function drawFighter(ctx,f,t){
const def=f.def;
const p=poseFor(f);
const flash=f.flashT>0&&(t>>1)%2===0;
ctx.save();
const airH=Math.max(0,ARENA.groundY-f.y);
const shScale=Math.max(0.4,1-airH/500);
ctx.fillStyle=`rgba(0,0,0,${0.32*shScale})`;
ctx.beginPath();
ctx.ellipse(f.x,ARENA.groundY+6,(def.width*0.9+14)*shScale,8*shScale,0,0,Math.PI*2);
ctx.fill();
for(const[ra,ry]of(currentStage==='piano'?[[0.24,0],[0.13,5]]:[[0.16,0],[0.08,5]])){
ctx.save();
ctx.globalAlpha=ra;
ctx.translate(f.x,2*ARENA.groundY-f.y+p.hop+ry);
ctx.scale(f.facing,-0.55);
if(p.ball){
ctx.fillStyle=def.color;
ctx.beginPath();
ctx.ellipse(0,-def.height*0.16,def.width*0.55,def.height*0.17,0,0,Math.PI*2);
ctx.fill();
}else{
drawBody(ctx,f,p,false);
}
ctx.restore();
}
ctx.translate(f.x,f.y-p.hop);
ctx.scale(f.facing,1);
if(p.ball){
const R=def.height*0.30;
ctx.translate(0,-R*0.92);
const flashB=flash;
const facetsN=9;
for(let i=0;i<facetsN;i+=1){
const a0=(i/facetsN)*Math.PI*2+0.35;
const a1=((i+1)/facetsN)*Math.PI*2+0.35;
const r0=R*(0.82+((i*37)%10)/38);
const r1=R*(0.82+(((i+1)*37)%10)/38);
facet(ctx,[[0,0],[Math.cos(a0)*r0,Math.sin(a0)*r0],[Math.cos(a1)*r1,Math.sin(a1)*r1]],i%3===0?def.paper:i%3===1?def.color:def.dark,flashB);
}
if(!flashB){
ctx.strokeStyle='rgba(40, 26, 12, 0.6)';
ctx.lineWidth=1.8;
for(let i=0;i<3;i+=1){
ctx.beginPath();
ctx.moveTo(-R*0.7,-R*(0.3-i*0.3));
ctx.lineTo(-R*0.15,-R*(0.05-i*0.3));
ctx.lineTo(R*0.3,-R*(0.38-i*0.3));
ctx.lineTo(R*0.68,-R*(0.12-i*0.3));
ctx.stroke();
}
}
ctx.restore();
return;
}
if(p.crumple){
ctx.translate(0,-def.height*0.06);
ctx.rotate(0.1);
ctx.scale(1.22,0.5);
}else{
ctx.rotate(p.lean*0.35);
if(p.squash)ctx.scale(1+p.squash*0.22,1-p.squash*0.3);
}
drawBody(ctx,f,p,flash);
if(p.crumple&&!flash){
ctx.strokeStyle='rgba(40, 26, 12, 0.65)';
ctx.lineWidth=2;
const H=def.height;
for(let i=0;i<4;i+=1){
ctx.beginPath();
ctx.moveTo(-H*0.3,-H*(0.2+i*0.14));
ctx.lineTo(-H*0.05,-H*(0.3+i*0.14));
ctx.lineTo(H*0.12,-H*(0.18+i*0.14));
ctx.lineTo(H*0.3,-H*(0.28+i*0.14));
ctx.stroke();
}
}
ctx.restore();
if(p.guard){
ctx.save();
ctx.translate(f.x,f.y-p.hop);
ctx.scale(f.facing,1);
drawFan(ctx,f,def.height,flash);
ctx.restore();
}
}
export function drawProjectiles(ctx,fx,t){
for(const pr of fx.projectiles){
ctx.save();
ctx.translate(pr.x,pr.y);
if(pr.disc){
ctx.rotate(t*0.55);
ctx.fillStyle='#fdf6ec';
ctx.beginPath();
ctx.ellipse(0,0,pr.radius*1.5,pr.radius*0.55,0,0,Math.PI*2);
ctx.fill();
ctx.strokeStyle=pr.color;
ctx.lineWidth=3;
ctx.stroke();
ctx.fillStyle=pr.color;
ctx.beginPath();
ctx.arc(0,0,3.5,0,Math.PI*2);
ctx.fill();
ctx.restore();
continue;
}
if(pr.shot){
const dir=pr.vx>=0?1:-1;
const L=pr.radius*(pr.radius>20?3.4:2.6);
ctx.scale(dir,1);
facet(ctx,[[L,0],[-L*0.7,-L*0.16],[-L*0.45,0]],'#fdf6ec',false);
facet(ctx,[[L,0],[-L*0.45,0],[-L*0.7,L*0.16]],'#e8dcc4',false);
facet(ctx,[[-L*0.45,0],[-L*0.95,-L*0.34],[-L*0.8,0]],pr.color,false);
facet(ctx,[[-L*0.45,0],[-L*0.8,0],[-L*0.95,L*0.34]],pr.color,false);
ctx.restore();
continue;
}
ctx.rotate(t*0.45+pr.x*0.02);
const r=pr.radius*1.5;
ctx.fillStyle='#fdf6ec';
for(let i=0;i<4;i+=1){
ctx.rotate(Math.PI/2);
ctx.beginPath();
ctx.moveTo(0,0);
ctx.lineTo(r,-r*0.28);
ctx.lineTo(r*0.3,r*0.42);
ctx.closePath();
ctx.fill();
ctx.strokeStyle='rgba(74, 48, 24, 0.5)';
ctx.lineWidth=1.2;
ctx.stroke();
}
const g=ctx.createRadialGradient(0,0,1,0,0,r*0.8);
g.addColorStop(0,pr.color);
g.addColorStop(1,'rgba(255,255,255,0)');
ctx.fillStyle=g;
ctx.beginPath();
ctx.arc(0,0,r*0.8,0,Math.PI*2);
ctx.fill();
ctx.restore();
}
}
export function drawParticles(ctx,fx){
for(const p of fx.particles){
const a=Math.max(0,p.life/p.max);
ctx.save();
ctx.globalAlpha=a;
if(p.kind==='spark'){
ctx.fillStyle=p.color;
ctx.translate(p.x,p.y);
ctx.rotate(Math.atan2(p.vy,p.vx));
ctx.fillRect(-p.size,-1.5,p.size*2,3);
}else if(p.kind==='ring'){
ctx.strokeStyle=p.color;
ctx.lineWidth=3;
ctx.beginPath();
ctx.arc(p.x,p.y,p.size,0,Math.PI*2);
ctx.stroke();
}else if(p.kind==='dust'){
ctx.fillStyle=p.color;
ctx.beginPath();
ctx.arc(p.x,p.y,p.size*a,0,Math.PI*2);
ctx.fill();
}else if(p.kind==='paper'){
ctx.fillStyle=p.color;
ctx.translate(p.x,p.y);
ctx.rotate(p.rot);
ctx.fillRect(-p.size/2,-p.size/3,p.size,p.size*0.66);
ctx.strokeStyle='rgba(74, 48, 24, 0.4)';
ctx.lineWidth=1;
ctx.strokeRect(-p.size/2,-p.size/3,p.size,p.size*0.66);
}else if(p.kind==='star'){
ctx.translate(p.x,p.y);
ctx.rotate(p.rot||0);
star(ctx,0,0,Math.max(2,p.size*a),p.color);
ctx.fillStyle=W85;
ctx.beginPath();
ctx.arc(0,0,Math.max(1.2,p.size*a*0.22),0,Math.PI*2);
ctx.fill();
}
ctx.restore();
}
for(const f of fx.floaters){
const a=Math.max(0,f.life/f.max);
ctx.save();
ctx.globalAlpha=Math.min(1,a*1.6);
const sc=f.age!=null&&f.age<6?0.55+0.45*(f.age/6):1;
ctx.translate(f.x,f.y);
ctx.scale(sc,sc);
outlineText(ctx,f.text,0,0,f.big?40:28,f.color);
ctx.restore();
}
}
export function drawCaptions(ctx,fx,groundScreenY){
for(const c of fx.captions){
const a=Math.max(0,c.life/c.max);
ctx.save();
ctx.globalAlpha=Math.min(1,a*2);
const label=`${c.line1} — ${c.line2}`;
ctx.font='900 23px system-ui, sans-serif';
const w=ctx.measureText(label).width+52;
const h=46;
const x=ARENA.width/2-w/2;
const y=groundScreenY-h-8;
ctx.fillStyle='rgba(20, 14, 8, 0.35)';
rr(ctx,x+3,y+4,w,h,6);
ctx.fill();
ctx.fillStyle='rgba(14, 10, 6, 0.92)';
rr(ctx,x,y,w,h,6);
ctx.fill();
ctx.strokeStyle='rgba(253, 246, 236, 0.35)';
ctx.lineWidth=1.6;
ctx.stroke();
ctx.fillStyle=c.color;
ctx.fillRect(x,y,9,h);
text(ctx,label,ARENA.width/2+5,y+h/2+1,23,'#fdf6ec');
ctx.restore();
}
}
function miniGlyph(ctx,def,cx,cy,s){
facet(ctx,[[cx-s,cy],[cx,cy-s*0.8],[cx,cy+s*0.8]],def.color,false);
facet(ctx,[[cx+s,cy],[cx,cy-s*0.8],[cx,cy+s*0.8]],def.dark,false);
ctx.fillStyle=def.accent;
if(def.id==='hane'){
ctx.beginPath();
ctx.moveTo(cx+s*0.4,cy-s*0.15);
ctx.lineTo(cx+s*1.5,cy);
ctx.lineTo(cx+s*0.4,cy+s*0.2);
ctx.closePath();
ctx.fill();
}else if(def.id==='tsuno'){
ctx.beginPath();
ctx.moveTo(cx-s*0.7,cy-s*0.6);
ctx.lineTo(cx-s*0.9,cy-s*1.3);
ctx.lineTo(cx-s*0.3,cy-s*0.75);
ctx.closePath();
ctx.fill();
ctx.beginPath();
ctx.moveTo(cx+s*0.7,cy-s*0.6);
ctx.lineTo(cx+s*0.9,cy-s*1.3);
ctx.lineTo(cx+s*0.3,cy-s*0.75);
ctx.closePath();
ctx.fill();
}else if(def.id==='inari'){
ctx.beginPath();
ctx.moveTo(cx-s*0.6,cy-s*0.55);
ctx.lineTo(cx-s*0.5,cy-s*1.35);
ctx.lineTo(cx-s*0.05,cy-s*0.7);
ctx.closePath();
ctx.fill();
ctx.beginPath();
ctx.moveTo(cx+s*0.6,cy-s*0.55);
ctx.lineTo(cx+s*0.5,cy-s*1.35);
ctx.lineTo(cx+s*0.05,cy-s*0.7);
ctx.closePath();
ctx.fill();
}else if(def.id==='cho'){
ctx.beginPath();
ctx.moveTo(cx-s*0.1,cy-s*0.3);
ctx.lineTo(cx-s*1.2,cy-s*1.2);
ctx.lineTo(cx-s*1.1,cy+s*0.2);
ctx.closePath();
ctx.fill();
ctx.beginPath();
ctx.moveTo(cx+s*0.1,cy-s*0.3);
ctx.lineTo(cx+s*1.2,cy-s*1.2);
ctx.lineTo(cx+s*1.1,cy+s*0.2);
ctx.closePath();
ctx.fill();
}else if(def.id==='kamakiri'){
ctx.beginPath();
ctx.moveTo(cx-s*0.5,cy+s*0.4);
ctx.lineTo(cx-s*1.1,cy-s*1.1);
ctx.lineTo(cx-s*0.2,cy-s*0.6);
ctx.closePath();
ctx.fill();
ctx.beginPath();
ctx.moveTo(cx+s*0.5,cy+s*0.4);
ctx.lineTo(cx+s*1.1,cy-s*1.1);
ctx.lineTo(cx+s*0.2,cy-s*0.6);
ctx.closePath();
ctx.fill();
}else if(def.id==='komori'){
ctx.beginPath();
ctx.moveTo(cx-s*0.2,cy-s*0.4);
ctx.lineTo(cx-s*1.4,cy-s*0.9);
ctx.lineTo(cx-s*1.2,cy+s*0.3);
ctx.lineTo(cx-s*0.6,cy-s*0.1);
ctx.closePath();
ctx.fill();
ctx.beginPath();
ctx.moveTo(cx+s*0.2,cy-s*0.4);
ctx.lineTo(cx+s*1.4,cy-s*0.9);
ctx.lineTo(cx+s*1.2,cy+s*0.3);
ctx.lineTo(cx+s*0.6,cy-s*0.1);
ctx.closePath();
ctx.fill();
}else if(def.id==='kani'){
ctx.beginPath();
ctx.arc(cx-s*0.85,cy-s*0.3,s*0.42,0,Math.PI*2);
ctx.arc(cx+s*0.85,cy-s*0.3,s*0.42,0,Math.PI*2);
ctx.fill();
}else if(def.id==='kame'){
ctx.beginPath();
ctx.arc(cx,cy+s*0.35,s*0.95,Math.PI,0);
ctx.closePath();
ctx.fill();
}else if(def.id==='kabuto'){
ctx.beginPath();
ctx.moveTo(cx,cy-s*0.5);
ctx.lineTo(cx-s*0.15,cy-s*0.5);
ctx.lineTo(cx-s*0.8,cy-s*1.3);
ctx.lineTo(cx-s*0.45,cy-s*1.35);
ctx.lineTo(cx,cy-s*0.8);
ctx.lineTo(cx+s*0.45,cy-s*1.35);
ctx.lineTo(cx+s*0.8,cy-s*1.3);
ctx.lineTo(cx+s*0.15,cy-s*0.5);
ctx.closePath();
ctx.fill();
}else{
ctx.beginPath();
ctx.arc(cx-s*0.4,cy-s*0.85,s*0.2,0,Math.PI*2);
ctx.arc(cx+s*0.4,cy-s*0.85,s*0.2,0,Math.PI*2);
ctx.fill();
}
}
function portraitChip(ctx,x,y,f){
ctx.save();
ctx.fillStyle='rgba(12, 9, 6, 0.72)';
rr(ctx,x,y,58,58,9);
ctx.fill();
ctx.strokeStyle=f.def.color;
ctx.lineWidth=2.5;
ctx.stroke();
miniGlyph(ctx,f.def,x+29,y+32,15);
ctx.restore();
}
function healthBar(ctx,x,y,w,f,alignRight){
const ratio=Math.max(0,f.hp/f.maxHp);
ctx.save();
ctx.fillStyle='rgba(0,0,0,0.55)';
rr(ctx,x-3,y-3,w+6,26,6);
ctx.fill();
ctx.fillStyle='#5a1010';
ctx.fillRect(x,y,w,20);
const gw=w*Math.max(0,(f._ghost??f.hp)/f.maxHp);
ctx.fillStyle=GOLD;
if(alignRight)ctx.fillRect(x+w-gw,y,gw,20);
else ctx.fillRect(x,y,gw,20);
const hw=w*ratio;
const grad=ctx.createLinearGradient(x,y,x,y+20);
grad.addColorStop(0,'#7dff6a');
grad.addColorStop(0.55,'#2ecc40');
grad.addColorStop(1,'#1a7a2a');
ctx.fillStyle=grad;
if(alignRight)ctx.fillRect(x+w-hw,y,hw,20);
else ctx.fillRect(x,y,hw,20);
ctx.strokeStyle='rgba(20, 14, 8, 0.55)';
ctx.lineWidth=2;
for(let i=1;i<10;i+=1){
const sx=x+(w/10)*i;
ctx.beginPath();
ctx.moveTo(sx,y);
ctx.lineTo(sx,y+20);
ctx.stroke();
}
if(ratio>0&&ratio<1){
const bx=alignRight?x+w-hw:x+hw;
ctx.strokeStyle=W;
ctx.lineWidth=2.4;
ctx.beginPath();
ctx.moveTo(bx,y-2);
ctx.lineTo(bx+(alignRight?4:-4),y+5);
ctx.lineTo(bx,y+10);
ctx.lineTo(bx+(alignRight?4:-4),y+15);
ctx.lineTo(bx,y+22);
ctx.stroke();
}
ctx.strokeStyle='rgba(253, 246, 236, 0.85)';
ctx.lineWidth=2;
ctx.strokeRect(x,y,w,20);
ctx.restore();
}
function creasePips(ctx,x,y,f,alignRight,t){
const filled=Math.max(0,Math.min(7,Math.ceil(f.crease*7/100)));
const pw=20;
const step=25;
const total=7*step-5;
ctx.save();
ctx.font='800 11px system-ui, sans-serif';
ctx.textBaseline='middle';
const labelW=ctx.measureText('CREASE').width;
const ofW=ctx.measureText('7 OF 7').width;
let lx;let px;let ox;
if(!alignRight){lx=x;px=x+labelW+8;ox=px+total+8;}
else{ox=x-ofW;px=ox-8-total;lx=px-8-labelW;}
ctx.fillStyle='rgba(255,255,255,0.8)';
ctx.textAlign='left';
ctx.fillText('CREASE',lx,y+6);
const danger=filled<=1&&f.state!=='crumpled';
const flashOn=danger&&(t>>3)%2===0;
for(let i=0;i<7;i+=1){
const idx=alignRight?6-i:i;
const on=idx<filled;
const pipX=px+i*step;
ctx.fillStyle=on?(flashOn?'#ff5a3c':'#bfe3ff'):'rgba(255,255,255,0.18)';
rr(ctx,pipX,y,pw,12,3);
ctx.fill();
ctx.strokeStyle='rgba(20, 30, 50, 0.6)';
ctx.lineWidth=1.2;
ctx.stroke();
if(on){
ctx.strokeStyle='rgba(40, 70, 110, 0.5)';
ctx.beginPath();
ctx.moveTo(pipX+3,y+9);
ctx.lineTo(pipX+8,y+3);
ctx.lineTo(pipX+14,y+8);
ctx.stroke();
}
}
ctx.fillStyle=W85;
ctx.fillText(`${filled} OF 7`,ox,y+6);
ctx.restore();
}
function foldMeter(ctx,x,y,w,f,alignRight,keyHint,t){
const ratio=f.meter/100;
ctx.save();
ctx.fillStyle='rgba(0,0,0,0.55)';
rr(ctx,x-2,y-2,w+4,17,5);
ctx.fill();
ctx.fillStyle='#16233d';
ctx.fillRect(x,y,w,13);
const mw=w*ratio;
const grad=ctx.createLinearGradient(x,y,x+w,y);
grad.addColorStop(0,'#37b6ff');
grad.addColorStop(1,'#ffe14a');
ctx.fillStyle=ratio>=1?'#ffe14a':grad;
if(alignRight)ctx.fillRect(x+w-mw,y,mw,13);
else ctx.fillRect(x,y,mw,13);
ctx.strokeStyle='rgba(253, 246, 236, 0.5)';
ctx.lineWidth=1.4;
for(let i=1;i<4;i+=1){
const sx=x+(w/4)*i;
ctx.beginPath();
ctx.moveTo(sx,y);
ctx.lineTo(sx,y+13);
ctx.stroke();
}
if(ratio>=1){
ctx.strokeStyle=W;
ctx.lineWidth=1.6;
ctx.strokeRect(x,y,w,13);
}
ctx.restore();
text(ctx,'FOLD',alignRight?x+w:x,y+26,11,'rgba(255,255,255,0.8)',alignRight?'right':'left',800);
if(ratio>=1){
ctx.save();
ctx.globalAlpha=0.72+0.28*Math.sin((t||0)*0.16);
text(ctx,`MASTER FOLD READY — ${keyHint}`,alignRight?x+w:x,y-14,16,'#ffe14a',alignRight?'right':'left',900);
ctx.restore();
}
}
export function drawHUD(ctx,game,t){
const{p1,p2,round,timer}=game;
const W=ARENA.width;
ctx.save();
ctx.fillStyle='rgba(10, 8, 6, 0.62)';
rr(ctx,20,6,560,56,10);
ctx.fill();
rr(ctx,W-580,6,560,56,10);
ctx.fill();
ctx.restore();
portraitChip(ctx,30,12,p1);
portraitChip(ctx,W-88,12,p2);
text(ctx,p1.def.name,98,28,25,p1.def.color,'left');
text(ctx,`${p1.def.arch} · ${p1.def.gsm} GSM`,98,52,12,W85,'left',700);
text(ctx,p2.def.name,W-98,28,25,p2.def.color,'right');
text(ctx,`${p2.def.arch} · ${p2.def.gsm} GSM`,W-98,52,12,W85,'right',700);
for(let i=0;i<2;i+=1){
if(i<p1.roundsWon)star(ctx,560+i*24,24,9,GOLD);
else star(ctx,560+i*24,24,9,'rgba(255,255,255,0.4)',true);
if(i<p2.roundsWon)star(ctx,W-560-i*24,24,9,GOLD);
else star(ctx,W-560-i*24,24,9,'rgba(255,255,255,0.4)',true);
}
healthBar(ctx,98,64,470,p1,false);
healthBar(ctx,W-568,64,470,p2,true);
creasePips(ctx,98,92,p1,false,t);
creasePips(ctx,W-98,92,p2,true,t);
ctx.save();
ctx.translate(W/2,62);
ctx.rotate(-0.03);
ctx.fillStyle='rgba(20, 14, 8, 0.35)';
rr(ctx,-50,-28,104,58,7);
ctx.fill();
ctx.fillStyle='#fdf6ec';
rr(ctx,-54,-32,104,58,7);
ctx.fill();
ctx.strokeStyle=timer<=10?'#e84a5f':'#7a5a2e';
ctx.lineWidth=2.4;
ctx.stroke();
ctx.fillStyle='#b03a2e';
ctx.beginPath();
ctx.arc(0,-24,4.5,0,Math.PI*2);
ctx.fill();
text(ctx,String(Math.max(0,Math.ceil(timer))),0,0,36,timer<=10?'#e84a5f':'#26221c');
ctx.restore();
star(ctx,W/2-62,112,8,GOLD);
text(ctx,`ROUND ${round} OF 3`,W/2+6,112,14,'rgba(255,255,255,0.92)','center',800);
if(game.ladder&&game.ladder.active){
ctx.fillStyle='rgba(12, 9, 6, 0.72)';
const label=`TITLE LADDER — RUNG ${game.ladder.rung} OF 9`;
ctx.font='900 15px system-ui, sans-serif';
const lw=ctx.measureText(label).width+44;
rr(ctx,W/2-lw/2,126,lw,28,6);
ctx.fill();
star(ctx,W/2-lw/2+16,140,8,GOLD);
text(ctx,label,W/2+8,140,15,GOLD);
}
if(p1.combo>=2){
outlineText(ctx,`${p1.combo} HITS`,96,192,40,GOLD);
text(ctx,'COMBO',96,228,14,W85,'center',800);
}
if(p2.combo>=2){
outlineText(ctx,`${p2.combo} HITS`,W-96,192,40,GOLD);
text(ctx,'COMBO',W-96,228,14,W85,'center',800);
}
foldMeter(ctx,36,678,300,p1,false,'J',t);
foldMeter(ctx,W-336,678,300,p2,true,'SHIFT',t);
}
export function drawBanner(ctx,line1,line2,color=W,big=84){
ctx.save();
ctx.globalAlpha=0.92;
ctx.fillStyle='rgba(10, 6, 20, 0.45)';
ctx.fillRect(0,250,ARENA.width,190);
ctx.restore();
outlineText(ctx,line1,ARENA.width/2,320,big,color);
if(line2)text(ctx,line2,ARENA.width/2,392,22,'rgba(255,255,255,0.9)','center',700);
}
export function drawButton(ctx,rect,label,hover,sub=null){
ctx.save();
ctx.fillStyle=hover?'#ffb347':'rgba(20, 12, 32, 0.85)';
rr(ctx,rect.x,rect.y,rect.w,rect.h,10);
ctx.fill();
ctx.strokeStyle=hover?W:'rgba(255,255,255,0.5)';
ctx.lineWidth=2;
ctx.stroke();
text(ctx,label,rect.x+rect.w/2,rect.y+rect.h/2-(sub?10:0),24,hover?'#1a1026':W);
if(sub)text(ctx,sub,rect.x+rect.w/2,rect.y+rect.h/2+18,13,hover?'#3a2a10':'rgba(255,255,255,0.7)','center',600);
ctx.restore();
}
export function drawTagButton(ctx,rect,label,hover,sub=null){
ctx.save();
ctx.translate(rect.x+rect.w/2,rect.y+rect.h/2);
ctx.rotate(-0.015);
ctx.fillStyle='rgba(20, 14, 8, 0.35)';
rr(ctx,-rect.w/2+3,-rect.h/2+4,rect.w,rect.h,7);
ctx.fill();
ctx.fillStyle=hover?'#ffe9b0':'#fdf6ec';
rr(ctx,-rect.w/2,-rect.h/2,rect.w,rect.h,7);
ctx.fill();
ctx.strokeStyle='#7a5a2e';
ctx.lineWidth=2;
ctx.stroke();
ctx.fillStyle='#b03a2e';
ctx.beginPath();
ctx.arc(0,-rect.h/2+7,4,0,Math.PI*2);
ctx.fill();
text(ctx,label,0,sub?-8:2,23,'#26221c');
if(sub)text(ctx,sub,0,17,12,'#8a5a17','center',700);
ctx.restore();
}
export function drawTitle(ctx,t,hover){
drawStage(ctx,t);
ctx.fillStyle='rgba(10, 6, 20, 0.45)';
ctx.fillRect(0,0,ARENA.width,ARENA.height);
outlineText(ctx,'PAPER',ARENA.width/2,168,108,'#fdf6ec');
outlineText(ctx,'CLASH',ARENA.width/2,278,108,'#ffb347');
text(ctx,'O R I G A M I   D E S K   F I G H T E R S',ARENA.width/2,348,21,W,'center',800);
text(ctx,'Ten folded fighters, 110 moves. Every reach measured in centimetres, on the ruler they stand on.',ARENA.width/2,380,17,'rgba(255,255,255,0.9)','center',600);
drawButton(ctx,{x:490,y:404,w:300,h:54},'FIGHT',hover.start,'local versus · keyboard');
drawButton(ctx,{x:490,y:466,w:300,h:50},'TITLE LADDER',hover.ladder,'9 CPU rungs to the paper crown');
drawButton(ctx,{x:490,y:524,w:300,h:50},'COMBO TRIALS',hover.trials,hover.trialsSub||'60 scripted trials · 6 per fighter');
drawButton(ctx,{x:490,y:582,w:300,h:46},'HOW TO PLAY',hover.how,'controls for both players');
text(ctx,'P1: A/D move · W jump · F/G attacks · H special · J FOLD super',ARENA.width/2,648,15,W85,'center',600);
text(ctx,'P2: Arrows move · , . attacks · / special · Shift FOLD super',ARENA.width/2,672,15,W85,'center',600);
text(ctx,'M mute · Esc pause · click or press Enter to start',ARENA.width/2,700,13,'rgba(255,255,255,0.6)','center',600);
}
export function drawHowTo(ctx,hoverBack){
drawStage(ctx,0);
ctx.fillStyle='rgba(10, 6, 20, 0.74)';
ctx.fillRect(0,0,ARENA.width,ARENA.height);
outlineText(ctx,'HOW TO PLAY',ARENA.width/2,58,46,'#ffb347');
const cols=[
{title:'PLAYER 1 — left side',rows:[['Move','A / D'],['Jump','W'],['Block — raise the fan','hold away from foe'],['Fan parry — fan up as a hit lands','timed block'],['Light attack','F'],['Heavy attack','G'],['Low attack','S + F'],['Throw (beats the fan)','F + G'],['Dash attack','F / G while dashing'],['Special — 25 FOLD','H'],['Air special — 25 FOLD','H in air'],['Unique — 25 FOLD','S + H'],['FOLD super — full meter','J'],['Dash','tap A A / D D']]},
{title:'PLAYER 2 — right side',rows:[['Move','← / →'],['Jump','↑'],['Block — raise the fan','hold away from foe'],['Fan parry — fan up as a hit lands','timed block'],['Light attack',','],['Heavy attack','.'],['Low attack','↓ + ,'],['Throw (beats the fan)',', + .'],['Dash attack',', / . while dashing'],['Special — 25 FOLD','/'],['Air special — 25 FOLD','/ in air'],['Unique — 25 FOLD','↓ + /'],['FOLD super — full meter','Right Shift'],['Dash','tap ← ← / → →']]},
];
cols.forEach((col,ci)=>{
const x0=130+ci*570;
text(ctx,col.title,x0,112,21,W,'left',800);
col.rows.forEach((row,ri)=>{
const y=142+ri*29;
text(ctx,row[0],x0,y,15,'rgba(255,255,255,0.9)','left',600);
text(ctx,row[1],x0+420,y,15,GOLD,'right',800);
});
});
text(ctx,'Hold AWAY to raise your paper fan — fanned hits only chip, but every one creases the fan (CREASE pips under your health).',ARENA.width/2,566,16,W,'center',600);
text(ctx,'At CREASE 0 OF 7 the fan crumples: CREASE BREAK, and the next hit is a free punish. Raise the fan just as a hit lands to PARRY it back.',ARENA.width/2,590,16,W,'center',600);
text(ctx,'One player? Pick a CPU opponent on the select screen, or climb the 7-rung TITLE LADDER.',ARENA.width/2,614,16,GOLD,'center',600);
drawButton(ctx,{x:490,y:640,w:300,h:48},'BACK',hoverBack);
}
const THUMB={
night:['#101c33','#1d2f52','#4a3421'],window:['#8fa8a0','#55705f','#ddd5c2'],
drafting:['#274a73','#1d3a5f','#6a5136'],shelf:['#54371f','#33200f','#241608'],
kitchen:['#e6ede8','#c3d2c8','#c9b995'],class:['#1e4634','#2a5a44','#8a6a42'],
piano:['#17171e','#0a0a0e','#050507']};
export function drawStageThumb(ctx,x,y,w,h,id){
const c=THUMB[id]||THUMB.night;
ctx.save();
ctx.beginPath();
rr(ctx,x,y,w,h,5);
ctx.clip();
const g=ctx.createLinearGradient(0,y,0,y+h);
g.addColorStop(0,c[0]);
g.addColorStop(1,c[1]);
ctx.fillStyle=g;
ctx.fillRect(x,y,w,h);
ctx.fillStyle=c[2];
ctx.fillRect(x,y+h*0.68,w,h*0.32);
if(id==='piano'){
ctx.fillStyle='#f2ede0';
ctx.fillRect(x,y+h*0.68,w,h*0.2);
ctx.fillStyle='#0c0c0e';
for(let i=0;i<7;i+=1)ctx.fillRect(x+3+i*(w-6)/7,y+h*0.68,2,h*0.2);
}else if(id==='shelf'){
ctx.fillStyle='#7a2e35';
for(let i=0;i<5;i+=1)ctx.fillRect(x+5+i*(w-10)/5,y+h*0.18,(w-14)/5,h*0.44);
}else if(id==='window'||id==='garden'){
ctx.strokeStyle='rgba(240,248,255,0.7)';
ctx.lineWidth=1.4;
ctx.beginPath();
ctx.moveTo(x+w/2,y);ctx.lineTo(x+w/2,y+h*0.68);
ctx.moveTo(x,y+h*0.34);ctx.lineTo(x+w,y+h*0.34);
ctx.stroke();
}else if(id==='class'){
ctx.fillStyle='rgba(240,248,240,0.75)';
ctx.fillRect(x+6,y+h*0.2,w*0.5,2);
ctx.fillRect(x+6,y+h*0.36,w*0.62,2);
ctx.fillRect(x+6,y+h*0.52,w*0.4,2);
}else if(id==='kitchen'){
ctx.fillStyle='#31556e';
ctx.fillRect(x+w-16,y+h*0.34,9,h*0.3);
}else if(id==='drafting'){
ctx.strokeStyle='rgba(233,241,248,0.9)';
ctx.lineWidth=1.4;
ctx.strokeRect(x+5,y+h*0.14,w-10,h*0.48);
}else{
ctx.fillStyle='rgba(255, 214, 140, 0.85)';
ctx.beginPath();
ctx.arc(x+w*0.7,y+h*0.3,4,0,Math.PI*2);
ctx.fill();
}
ctx.restore();
}
function wrapLines(str,max){
const words=str.split(' ');
const lines=[];
let cur='';
for(const w of words){
if((cur+' '+w).trim().length>max&&cur){lines.push(cur);cur=w;}
else cur=(cur+' '+w).trim();
}
if(cur)lines.push(cur);
return lines.slice(0,2);
}
let gameMaxBeaten=0;
function drawFighterPanel(ctx,x,side,def,t,active,pat){
const y=56;
const w=340;
const h=470;
const sideColor=side===1?'#ff5a3c':'#37b6ff';
ctx.save();
ctx.fillStyle='rgba(12, 8, 24, 0.82)';
rr(ctx,x,y,w,h,14);
ctx.fill();
ctx.strokeStyle=active?sideColor:'rgba(255,255,255,0.3)';
ctx.lineWidth=active?3.5:2;
ctx.stroke();
ctx.fillStyle=sideColor;
rr(ctx,x+12,y+10,92,26,6);
ctx.fill();
text(ctx,`PLAYER ${side}`,x+58,y+24,15,W);
ctx.fillStyle=def.dark;
ctx.beginPath();
ctx.arc(x+w/2,y+104,66,0,Math.PI*2);
ctx.fill();
const ghost={def,x:x+w/2,y:y+170,facing:side===1?1:-1,state:'idle',stateT:t%60,walkPhase:0,flashT:0,move:null,parryT:99,crease:100,pattern:pat||0};
drawFighter(ctx,ghost,t);
text(ctx,def.name,x+w/2,y+216,30,def.color);
ctx.fillStyle='rgba(253, 246, 236, 0.92)';
const chipLabel=`${def.arch} · ${def.gsm} GSM`;
ctx.font='800 13px system-ui, sans-serif';
const cw=ctx.measureText(chipLabel).width+22;
rr(ctx,x+w/2-cw/2,y+236,cw,22,6);
ctx.fill();
text(ctx,chipLabel,x+w/2,y+247,13,'#26221c');
wrapLines(def.blurb,44).forEach((line,i)=>{
text(ctx,line,x+w/2,y+272+i*16,12,'rgba(255,255,255,0.78)','center',600);
});
text(ctx,`RULE: ${def.ruleName}`,x+w/2,y+310,12.5,def.accent,'center',900);
text(ctx,`PATTERN: ${PATTERNS[pat||0]}`,x+w/2,y+330,12,W85,'center',800);
const reach=Math.max(...MOVE_SLOTS.map((s)=>def[s.key]).filter((m)=>!m.shot).map((m)=>m.reachCm));
const stats=[
['REACH',reach/14],
['SPEED',def.speed/4.35],
['POWER',def.heavy.damage/15],
];
stats.forEach((s,si)=>{
const sy=y+352+si*20;
text(ctx,s[0],x+22,sy,11,'rgba(255,255,255,0.75)','left',700);
ctx.fillStyle='rgba(255,255,255,0.18)';
ctx.fillRect(x+86,sy-5,232,10);
ctx.fillStyle=def.color;
ctx.fillRect(x+86,sy-5,232*Math.min(1,s[1]),10);
});
FIGHTERS.forEach((d,i)=>{
const cx=x+12+(i%6)*52;
const cy=y+404+Math.floor(i/6)*32;
const picked=d===def;
const locked=isLocked(d.id,gameMaxBeaten);
ctx.fillStyle=picked?'rgba(255,255,255,0.2)':'rgba(255,255,255,0.06)';
rr(ctx,cx,cy,48,28,6);
ctx.fill();
ctx.strokeStyle=picked?sideColor:'rgba(255,255,255,0.25)';
ctx.lineWidth=picked?3:1.5;
ctx.stroke();
miniGlyph(ctx,locked?{...d,color:'#3a3f4a',dark:'#22252c',accent:'#565d6b',paper:'#2c2f36'}:d,cx+24,cy+10,6.5);
text(ctx,locked?'LOCKED':d.name,cx+24,cy+22,8,picked?W:'rgba(255,255,255,0.65)');
});
ctx.restore();
}
export function drawSelect(ctx,game,t,sel){
drawStage(ctx,t);
ctx.fillStyle='rgba(10, 6, 20, 0.55)';
ctx.fillRect(0,0,ARENA.width,ARENA.height);
outlineText(ctx,'CHOOSE YOUR FIGHTER',ARENA.width/2,30,36,W);
const p1d=FIGHTERS[sel.p1];
const p2d=FIGHTERS[sel.p2];
const pat=game.pat||{p1:0,p2:0};
gameMaxBeaten=game.maxBeaten||0;
drawFighterPanel(ctx,20,1,p1d,t,sel.focus===1,pat.p1);
drawFighterPanel(ctx,920,2,p2d,t,sel.focus===2,pat.p2);
const focusDef=sel.focus===1?p1d:p2d;
const tx=372;
const tw=536;
ctx.save();
ctx.fillStyle='rgba(12, 8, 24, 0.82)';
rr(ctx,tx,56,tw,470,14);
ctx.fill();
ctx.strokeStyle='rgba(255,255,255,0.3)';
ctx.lineWidth=2;
ctx.stroke();
text(ctx,`${focusDef.name} — MOVE LIST`,tx+tw/2,82,23,focusDef.color);
text(ctx,`${focusDef.title} · ${focusDef.arch} · ${focusDef.gsm} GSM · PLAYER ${sel.focus} KEYS`,tx+tw/2,106,13,'rgba(255,255,255,0.8)','center',700);
text(ctx,'INPUT',tx+14,132,12,'rgba(255,255,255,0.6)','left',800);
text(ctx,'MOVE',tx+96,132,12,'rgba(255,255,255,0.6)','left',800);
text(ctx,'REACH',tx+248,132,12,'rgba(255,255,255,0.6)','left',800);
text(ctx,'ON BLOCK',tx+tw-14,132,12,'rgba(255,255,255,0.6)','right',800);
MOVE_SLOTS.forEach((slot,i)=>{
const m=focusDef[slot.key];
const ry=156+i*30;
if(i%2===0){
ctx.fillStyle='rgba(255,255,255,0.05)';
ctx.fillRect(tx+8,ry-13,tw-16,27);
}
const isSuper=slot.key==='super';
text(ctx,sel.focus===1?slot.p1:slot.p2,tx+14,ry,13,GOLD,'left',800);
text(ctx,m.name,tx+96,ry,m.name.length>=22?11.5:m.name.length>=19?12.5:14,isSuper?'#ffe14a':W,'left',isSuper?900:700);
const bw=74*Math.min(1,m.reachCm/52);
ctx.fillStyle='rgba(255,255,255,0.15)';
ctx.fillRect(tx+248,ry-5,74,10);
ctx.fillStyle=m.shot?'#7ef0ff':focusDef.color;
ctx.fillRect(tx+248,ry-5,bw,10);
text(ctx,`${m.reachCm} CM${m.shot?' SHOT':''}`,tx+328,ry,12,'rgba(255,255,255,0.9)','left',700);
if(slot.key==='throwMove'){
ctx.fillStyle='rgba(255, 217, 74, 0.25)';
rr(ctx,tx+tw-110,ry-10,96,20,5);
ctx.fill();
text(ctx,'THROW',tx+tw-62,ry,11.5,GOLD,'center',900);
}else{
const adv=m.blockstun-((m.active-1)+m.recovery);
const safe=adv>=-4;
ctx.fillStyle=safe?'rgba(46, 204, 64, 0.22)':'rgba(232, 74, 95, 0.25)';
rr(ctx,tx+tw-110,ry-10,96,20,5);
ctx.fill();
text(ctx,safe?`SAFE ${adv>0?'+':''}${adv}`:`PUNISH ${adv}`,tx+tw-62,ry,11.5,safe?'#7dff6a':'#ff8fa0','center',900);
}
});
text(ctx,`RULE: ${focusDef.ruleName} — ${focusDef.ruleText}`,tx+tw/2,484,11.5,focusDef.accent,'center',700);
text(ctx,sel.focus===1?'W / S — PATTERN · A / D — FIGHTER':'↑ / ↓ — PATTERN · ← / → — FIGHTER',tx+tw/2,506,11.5,'rgba(255,255,255,0.65)','center',600);
ctx.restore();
STAGES.forEach((s,i)=>{
const sx=16+i*180;
const on=game.stage===s.id;
ctx.fillStyle=on?'#fdf6ec':'rgba(12, 8, 24, 0.8)';
rr(ctx,sx,540,168,46,7);
ctx.fill();
ctx.strokeStyle=on?GOLD:'rgba(255,255,255,0.4)';
ctx.lineWidth=2;
ctx.stroke();
drawStageThumb(ctx,sx+5,546,52,34,s.id);
text(ctx,s.name,sx+63,563,11.5,on?'#26221c':W,'left',800);
});
text(ctx,game.cpu?`P2 is the CPU (${['','EASY','NORMAL','HARD'][game.cpuLevel]||'NORMAL'}) — press C to change · T for stage`:'P2 is human — press C for a CPU opponent (easy / normal / hard) · T for stage',ARENA.width/2,606,14.5,W,'center',600);
drawTagButton(ctx,{x:376,y:624,w:250,h:48},'FIGHT!',sel.hoverFight,'best of 3 · 99 seconds');
drawTagButton(ctx,{x:654,y:624,w:250,h:48},'TITLE LADDER',sel.hoverLadder,'9 CPU rungs · your fighter');
text(ctx,contentLine(),ARENA.width/2,694,14,'rgba(255,255,255,0.75)','center',700);
}
export function drawTrialsList(ctx,game,t){
drawStage(ctx,t);
ctx.fillStyle='rgba(10, 6, 20, 0.62)';
ctx.fillRect(0,0,ARENA.width,ARENA.height);
outlineText(ctx,'COMBO TRIALS',ARENA.width/2,64,48,GOLD);
const def=FIGHTERS[game.trialFighter||0];
text(ctx,'‹',356,122,40,W);
text(ctx,'›',924,122,40,W);
text(ctx,def.name,ARENA.width/2,122,34,def.color);
text(ctx,`${def.title} · ${def.arch} · ${def.gsm} GSM — A/D or click arrows`,ARENA.width/2,152,14,'rgba(255,255,255,0.8)','center',600);
const cleared=game.trialsCleared||new Set();
for(let i=0;i<6;i+=1){
const type=TRIAL_TYPES[i];
const key=`${def.id}:${i}`;
const done=cleared.has(key);
const ry=196+i*62;
ctx.fillStyle=done?'rgba(125, 255, 106, 0.10)':'rgba(255,255,255,0.05)';
rr(ctx,340,ry,600,52,9);
ctx.fill();
ctx.strokeStyle=done?'#7dff6a':'rgba(255,255,255,0.3)';
ctx.lineWidth=1.6;
ctx.stroke();
text(ctx,`T${i+1}`,366,ry+26,17,GOLD,'left',900);
text(ctx,type.name,410,ry+17,16.5,W,'left',800);
text(ctx,type.steps.map((s)=>stepLabel(def,s)).join('  →  '),410,ry+38,12,'rgba(255,255,255,0.7)','left',600);
text(ctx,done?'✓ CLEAR':'—',916,ry+26,15,done?'#7dff6a':'rgba(255,255,255,0.4)','right',900);
}
text(ctx,`TRIALS CLEARED ${cleared.size} / 60`,ARENA.width/2,592,20,GOLD,'center',900);
text(ctx,'Click a trial to step onto the desk · Esc — back to title',ARENA.width/2,626,14,'rgba(255,255,255,0.65)','center',600);
}
export function drawTrialOverlay(ctx,game,t){
const tr=game.trial;
if(!tr)return;
const def=tr.fighter;
const steps=tr.steps;
const chipW=196;
const totalW=steps.length*chipW+(steps.length-1)*10;
let x=ARENA.width/2-totalW/2;
const y=128;
ctx.save();
ctx.fillStyle='rgba(12, 8, 24, 0.85)';
rr(ctx,ARENA.width/2-totalW/2-14,y-34,totalW+28,86,10);
ctx.fill();
ctx.strokeStyle='rgba(255, 217, 74, 0.5)';
ctx.lineWidth=1.6;
ctx.stroke();
text(ctx,`TRIAL T${tr.typeIdx+1} — ${tr.type.name} · ${def.name}`,ARENA.width/2,y-16,14.5,GOLD,'center',900);
steps.forEach((s,i)=>{
const cur=i===tr.idx&&!tr.cleared;
ctx.fillStyle=s.done?'rgba(125, 255, 106, 0.25)':cur?'rgba(255, 217, 74, 0.22)':'rgba(255,255,255,0.07)';
rr(ctx,x,y+2,chipW,30,6);
ctx.fill();
if(cur){
ctx.strokeStyle=GOLD;
ctx.lineWidth=2;
ctx.stroke();
}
text(ctx,`${s.done?'✓ ':''}${stepLabel(def,s.key)}`,x+chipW/2,y+17,12.5,s.done?'#7dff6a':W,'center',800);
x+=chipW+10;
});
text(ctx,'ESC — QUIT TRIAL',ARENA.width/2,y+44,11,'rgba(255,255,255,0.55)','center',600);
ctx.restore();
}
export function drawLadderScreen(ctx,game,t,hoverNext){
drawStage(ctx,t);
ctx.fillStyle='rgba(10, 6, 20, 0.62)';
ctx.fillRect(0,0,ARENA.width,ARENA.height);
const ladder=game.ladder;
outlineText(ctx,'TITLE LADDER',ARENA.width/2,108,52,GOLD);
text(ctx,`${ladder.beaten} OF ${LADDER.length} RUNGS FOLDED — the paper crown is ${LADDER.length-ladder.beaten} rung${LADDER.length-ladder.beaten===1?'':'s'} away`,ARENA.width/2,152,17,W,'center',600);
LADDER.forEach((rung,i)=>{
const foe=FIGHTER_BY_ID[rung.foe];
const ry=188+i*38;
const beaten=i<ladder.beaten;
const next=i===ladder.beaten;
ctx.fillStyle=next?'rgba(255, 217, 74, 0.14)':'rgba(255,255,255,0.04)';
rr(ctx,330,ry-19,620,38,8);
ctx.fill();
if(next){
ctx.strokeStyle=GOLD;
ctx.lineWidth=2;
ctx.stroke();
}
text(ctx,`RUNG ${i+1}`,352,ry,16,beaten?'#7dff6a':next?GOLD:'rgba(255,255,255,0.5)','left',900);
text(ctx,`${foe.name} — ${foe.title}`,460,ry,17,beaten||next?W:'rgba(255,255,255,0.55)','left',700);
text(ctx,`CPU LV ${rung.level}`,800,ry,14,'rgba(255,255,255,0.75)','right',700);
text(ctx,beaten?'✓ FOLDED':next?'NEXT →':'—',928,ry,15,beaten?'#7dff6a':next?GOLD:'rgba(255,255,255,0.4)','right',900);
});
const nextFoe=FIGHTER_BY_ID[LADDER[Math.min(LADDER.length-1,ladder.beaten)].foe];
drawTagButton(ctx,{x:490,y:540,w:300,h:54},`NEXT RUNG — ${nextFoe.name}`,hoverNext,'press Enter');
text(ctx,'Esc — abandon the climb',ARENA.width/2,626,14,'rgba(255,255,255,0.6)','center',600);
}
export function drawPause(ctx,hoverResume,hoverQuit){
ctx.fillStyle='rgba(8, 4, 16, 0.7)';
ctx.fillRect(0,0,ARENA.width,ARENA.height);
outlineText(ctx,'PAUSED',ARENA.width/2,260,72,W);
drawButton(ctx,{x:490,y:330,w:300,h:56},'RESUME',hoverResume);
drawButton(ctx,{x:490,y:400,w:300,h:56},'QUIT TO MENU',hoverQuit);
}
export function drawResults(ctx,game,t,hover){
const winner=game.matchWinner;
const loser=winner===game.p1?game.p2:game.p1;
const W=ARENA.width;
ctx.fillStyle='rgba(8, 4, 16, 0.5)';
ctx.fillRect(0,0,W,ARENA.height);
outlineText(ctx,`${winner.def.name} WINS!`,W/2,78,64,winner.def.color);
text(ctx,`PLAYER ${winner.side} TAKES THE MATCH, ${winner.roundsWon} ROUNDS TO ${loser.roundsWon}`,W/2,126,19,W,'center',800);
const ladder=game.ladder;
const champion=ladder&&ladder.active&&ladder.beaten>=9;
if(champion){
text(ctx,'★ PAPER CHAMPION — THE WHOLE LADDER, FOLDED ★',W/2,156,19,GOLD,'center',900);
}
{
const scaleDef=(f)=>({...f.def,height:f.def.height*0.52,width:f.def.width*0.52});
const winFig={def:scaleDef(winner),x:108,y:162,facing:1,state:'win',stateT:t%140,walkPhase:0,flashT:0,move:null,parryT:99,crease:100};
const ballFig={def:scaleDef(loser),x:196,y:162,facing:1,state:'ko',stateT:0,walkPhase:0,flashT:0,move:null,parryT:99,crease:100};
drawFighter(ctx,ballFig,t);
drawFighter(ctx,winFig,t);
}
ctx.save();
ctx.fillStyle='rgba(12, 8, 24, 0.85)';
rr(ctx,36,168,596,196,12);
ctx.fill();
ctx.strokeStyle='rgba(255,255,255,0.3)';
ctx.lineWidth=2;
ctx.stroke();
text(ctx,'ROUNDS',60,194,16,'rgba(255,255,255,0.7)','left',900);
(game.roundLog||[]).forEach((r,i)=>{
const ry=230+i*38;
const wDef=r.winnerSide===1?game.p1.def:game.p2.def;
text(ctx,`ROUND ${i+1}`,60,ry,16,'rgba(255,255,255,0.75)','left',800);
text(ctx,wDef.name,190,ry,17,wDef.color,'left',900);
text(ctx,r.ko?'KNOCK-OUT':`ON TIME — ${r.timeLeft} S LEFT`,608,ry,15,W,'right',700);
});
if(!(game.roundLog||[]).length){
text(ctx,'No rounds recorded.',60,230,15,'rgba(255,255,255,0.6)','left',600);
}
ctx.restore();
const st=game.stats||{p1:{},p2:{}};
const tot=(k)=>(st.p1[k]||0)+(st.p2[k]||0);
ctx.save();
ctx.fillStyle='rgba(12, 8, 24, 0.85)';
rr(ctx,36,380,596,76,12);
ctx.fill();
text(ctx,`HIGHLIGHTS — ${tot('throws')} THROWS · ${tot('folds')} MASTER FOLD${tot('folds')===1?'':'S'} · ${tot('breaks')} GUARD BREAKS`,334,402,16,GOLD,'center',800);
const bw=badgeFor(winner.side===1?st.p1:st.p2,game.roundLog||[],winner.side);
text(ctx,bw.earned?`★ NEW BADGE: ${bw.name} — ${bw.desc}`:`BADGE IN REACH: ${bw.name} — ${bw.value}/${bw.goal} · ${bw.desc}`,334,430,14,bw.earned?'#7dff6a':W85,'center',800);
ctx.restore();
const boxes=[
['BEST COMBO','maxCombo',(v)=>`${v} HITS`],
['DAMAGE DEALT','damage',(v)=>`${v}`],
['BLOCKS','blocks',(v)=>`${v}`],
];
boxes.forEach((b,i)=>{
const bx=36+i*206;
ctx.save();
ctx.fillStyle='rgba(12, 8, 24, 0.85)';
rr(ctx,bx,466,190,100,12);
ctx.fill();
ctx.strokeStyle='rgba(255,255,255,0.25)';
ctx.lineWidth=1.5;
ctx.stroke();
text(ctx,b[0],bx+95,488,13,'rgba(255,255,255,0.7)','center',900);
text(ctx,`${game.p1.def.name}  ${b[2](st.p1[b[1]]||0)}`,bx+95,518,16,game.p1.def.color,'center',800);
text(ctx,`${game.p2.def.name}  ${b[2](st.p2[b[1]]||0)}`,bx+95,546,16,game.p2.def.color,'center',800);
ctx.restore();
});
ctx.save();
ctx.fillStyle='rgba(12, 8, 24, 0.85)';
rr(ctx,660,168,584,390,12);
ctx.fill();
ctx.strokeStyle='rgba(255,255,255,0.3)';
ctx.lineWidth=2;
ctx.stroke();
if(ladder&&ladder.active){
text(ctx,'TITLE LADDER',684,194,16,GOLD,'left',900);
LADDER.forEach((rung,i)=>{
const foe=FIGHTER_BY_ID[rung.foe];
const ry=222+i*31;
const beaten=i<ladder.beaten;
const next=i===ladder.beaten&&!champion;
text(ctx,`RUNG ${i+1}`,684,ry,14,beaten?'#7dff6a':next?GOLD:'rgba(255,255,255,0.5)','left',800);
text(ctx,`${foe.name} · CPU LV ${rung.level}`,770,ry,14.5,beaten||next?W:'rgba(255,255,255,0.55)','left',700);
text(ctx,beaten?'✓':next?'NEXT':'—',1220,ry,14,beaten?'#7dff6a':next?GOLD:'rgba(255,255,255,0.4)','right',900);
});
text(ctx,champion?'LADDER COMPLETE — YOU ARE THE PAPER CHAMPION':`NEXT RIVAL: ${FIGHTER_BY_ID[LADDER[Math.min(LADDER.length-1,ladder.beaten)].foe].name}`,684,508,16,GOLD,'left',800);
text(ctx,champion?'Nine rungs, nine folds. The crown is paper, and it is yours.':'Win the rung to fold it. Lose, and the ladder keeps your place.',684,534,13,'rgba(255,255,255,0.7)','left',600);
}else{
text(ctx,'THE WINNER, IN PAPER',684,194,16,'rgba(255,255,255,0.7)','left',900);
miniGlyph(ctx,winner.def,760,268,44);
text(ctx,winner.def.name,830,252,30,winner.def.color,'left');
text(ctx,`${winner.def.title} · ${winner.def.arch} · ${winner.def.gsm} GSM`,830,284,14,W85,'left',700);
wrapLines(winner.def.blurb,52).forEach((line,i)=>{
text(ctx,line,684,330+i*20,14,'rgba(255,255,255,0.8)','left',600);
});
text(ctx,`Longest fold: ${winner.def.super.name} — REACH ${winner.def.super.reachCm} CM${winner.def.super.shot?' SHOT':''}`,684,396,15,GOLD,'left',700);
text(ctx,`The loser lies crumpled beside the ruler — a paper ball,`,684,440,14,'rgba(255,255,255,0.75)','left',600);
text(ctx,'ready to be smoothed out and folded again for the rematch.',684,464,14,'rgba(255,255,255,0.75)','left',600);
}
ctx.restore();
drawTagButton(ctx,{x:180,y:596,w:260,h:54},'REMATCH',hover.rematch,ladder&&ladder.active&&!champion?'retry the rung':'same fighters');
drawTagButton(ctx,{x:510,y:596,w:260,h:54},'NEW FIGHTERS',hover.newFighters,'back to select');
drawTagButton(ctx,{x:840,y:596,w:260,h:54},'MENU',hover.menu,'title screen');
}
export{drawFighter};
