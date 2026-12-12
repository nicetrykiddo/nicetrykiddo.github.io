(() => {
  'use strict';

  const tau=Math.PI*2;
  const clamp=(n,a=0,b=1)=>Math.min(b,Math.max(a,n));
  const mix=(a,b,t)=>a+(b-a)*t;
  const ease=n=>{const t=clamp(n);return t*t*(3-2*t);};
  const rand=i=>{const n=Math.sin((i+1)*92.769+25.38)*41710.601;return n-Math.floor(n);};

  const amount=station=>Number.isFinite(station?.amount)?clamp(station.amount):0;

  function geometry(width,height,progress,mobile,arrivals,step=0){
    const W=mobile?500:1440,H=900;
    const p=clamp(progress);
    const drift= Math.sin(p*Math.PI)*.78;
    const shift=(mobile?13:48)*drift, rise=(mobile?15:25)*drift;
    const floor=(mobile?377:630)-rise*.42;
    const x=mobile?275+shift:1047-shift, y=(mobile?165:288)-rise;
    const rw=mobile?142:207,rh=mobile?107:171;
    const dx=(mobile?331:1134)-shift*.5,dy=(mobile?329:581)-rise*.66;
    const lx=dx+(mobile?30:36),ly=dy-(mobile?69:103);
    const rx=(mobile?440:1322)-shift*.7,ry=(mobile?227:458)-rise*.4;
    const research=amount(arrivals?.research), arena=amount(arrivals?.arena);
    const projects=arrivals?amount(arrivals.projects):ease((p-.61)/.29);
    const contact=Math.max(arena,step>=3?1:0);
    const lift=(mobile?67:84)*research;
    const sash=y+rh*.12-(mobile?64:88)*research;
    const roof=[mobile?250+shift:1003-shift,(mobile?50:87)+(mobile?43:76)*projects];
    const grounded=mobile?[
      [lx-4,dy+9],[dx+110,dy+36],[404,floor+18],[335,floor+47],[276,floor+37],[215,floor+53],[137,floor+68],
    ]:[
      [lx-5,dy+19],[dx+139,dy+79],[1253-shift,floor+55],[1066-shift,floor+88],[953-shift,floor+103],[775-shift*.4,floor+129],[578,floor+157],
    ];
    const pull=[0,.13,.48,1,.94,.48,.03];
    const wire=grounded.map(([x,y],i)=>[x-(mobile?8:16)*pull[i]*research,y-lift*pull[i]]);
    const hinge=[rx-(mobile?20:30),ry+(mobile?27:38)];
    const arc=mix(-.75,.86,contact), arm=mobile?54:77;
    const tip=[hinge[0]+Math.sin(arc)*arm,hinge[1]-Math.cos(arc)*arm];
    return {W,H,sx:width/W,sy:height/H,p,mobile,floor,x,y,rw,rh,dx,dy,lx,ly,rx,ry,roof,wire,grounded,
      sash,research,contact,projects,glassFoot:[x+rw*.44,sash],throws:[hinge,tip]};
  }

  function wireGap(g){
    const a=g.wire[3],b=g.wire[4];
    return [.30,.69].map(t=>[mix(a[0],b[0],t),mix(a[1],b[1],t)]);
  }

  function bookends(g) {
    const point=([x,y])=>[x*g.sx,y*g.sy];
    return {lamp:point([g.lx,g.ly+12]),glass:point([g.x,g.y-12]),roof:point(g.roof),
      wire:g.wire.map(point),gap:wireGap(g).map(point),relay:point([g.rx,g.ry]),
      glassFoot:point(g.glassFoot),throws:g.throws.map(point)};
  }

  function path(ctx,pts){
    ctx.beginPath();ctx.moveTo(...pts[0]);
    for(let i=1;i<pts.length;i++) ctx.lineTo(...pts[i]);
  }
  function poly(ctx,pts,c){
    path(ctx,pts);ctx.closePath();ctx.fillStyle=c;ctx.fill();
  }
  function line(ctx,pts,c,w=1){
    path(ctx,pts);ctx.strokeStyle=c;ctx.lineWidth=w;ctx.stroke();
  }
  function round(ctx,x,y,w,h,r,fill){
    ctx.beginPath();ctx.moveTo(x+r,y);ctx.arcTo(x+w,y,x+w,y+h,r);ctx.arcTo(x+w,y+h,x,y+h,r);
    ctx.arcTo(x,y+h,x,y,r);ctx.arcTo(x,y,x+w,y,r);ctx.closePath();ctx.fillStyle=fill;ctx.fill();
  }
  function ellipse(ctx,x,y,rx,ry,fill){
    ctx.beginPath();ctx.ellipse(x,y,rx,ry,0,0,tau);ctx.fillStyle=fill;ctx.fill();
  }
  function vignette(ctx,x,y,rx,ry,stops){
    ctx.save();ctx.translate(x,y);ctx.scale(rx,ry);
    const gradient=ctx.createRadialGradient(0,0,0,0,0,1);
    for(const [offset,color] of stops) gradient.addColorStop(offset,color);
    ctx.fillStyle=gradient;ctx.fillRect(-1,-1,2,2);ctx.restore();
  }
  function arch(ctx,x,y,rx,ry,bottom=1){
    ctx.beginPath();ctx.moveTo(x-rx,y+ry*bottom);
    ctx.lineTo(x-rx,y);
    ctx.bezierCurveTo(x-rx,y-ry*.92,x-rx*.46,y-ry,x,y-ry);
    ctx.bezierCurveTo(x+rx*.46,y-ry,x+rx,y-ry*.92,x+rx,y);
    ctx.lineTo(x+rx,y+ry*bottom);ctx.closePath();
  }
  function etch(ctx,x,y,w,h,tint,alpha,salt) {
    ctx.save();ctx.globalAlpha=alpha;
    for(let i=0;i<47;i++){
      const t=i+salt;const ox=x+rand(t*11)*w,oy=y+rand(t*5+33)*h;
      ctx.fillStyle=tint;ctx.fillRect(ox,oy,1.5+rand(t+19)*6,1.9+rand(t*9+1)*3);
    }
    ctx.restore();
  }

  function roofRoom(ctx,g,time,lit) {
    const {mobile,projects}=g;
    const [x,y]=g.roof;
    const open=.92*Math.max(projects,lit*.74)+lit*.08;
    const span=mobile?233:443,ceil=(mobile?90:173)+(mobile?25:37)*open;
    const rim=[[x-span,y+ceil*.50],[x-span*.64,y-ceil*.57],[x+span*.56,y-ceil*.62],[x+span,y+ceil*.58]];
    const sky=ctx.createLinearGradient(x,y-ceil,x,y+ceil);
    sky.addColorStop(0,'#221c43');sky.addColorStop(.47,'#60517e');sky.addColorStop(1,'#988aaf');
    ctx.save();path(ctx,rim);ctx.closePath();ctx.clip();
    ctx.fillStyle=sky;ctx.fillRect(x-span,y-ceil,span*2,ceil*2);
    vignette(ctx,x+span*.20,y+ceil*.10,span*.85,ceil*1.48,[[0,'#afa0db7e'],[.58,'#735ba05c'],[1,'#4d3c6f00']]);
    for(let i=0;i<68;i++){
      const dx=x+(rand(i*3+18)-.5)*2*span,dy=y+(rand(i*5+15)-.5)*ceil*1.50;
      const a=.4+.45*rand(i+312)+Math.sin(time*.0011+i*1.9)*.11;
      const r=(i%14===0?3.6:1.7)*(mobile?.89:1);
      ctx.globalAlpha=a;ellipse(ctx,dx,dy,r,r*.86,'#dacded');
    }
    ctx.globalAlpha=1;
    const l=x-span*open,r=x+span*open;
    const board=ctx.createLinearGradient(0,y-ceil,0,y+ceil);
    board.addColorStop(0,'#1a1726');board.addColorStop(.64,'#413346');board.addColorStop(1,'#634e62');
    poly(ctx,[[x-span*1.42,y+ceil*.64],[x-span*1.2,y-ceil],[l+span*.07,y-ceil],[l-span*.05,y+ceil*.68]],board);
    poly(ctx,[[r-span*.07,y-ceil],[x+span*1.43,y-ceil],[x+span*1.38,y+ceil*.65],[r+span*.05,y+ceil*.68]],board);
    const railL=[[l+span*.04,y-ceil*.55],[l-span*.06,y+ceil*.55]];
    const railR=[[r-span*.03,y-ceil*.55],[r+span*.06,y+ceil*.55]];
    line(ctx,railL.map(([px,py])=>[px+span*.032,py+7]),'#170f24a0',mobile?19:28);
    line(ctx,railR.map(([px,py])=>[px-span*.032,py+7]),'#170f24a0',mobile?19:28);
    line(ctx,railL,'#a27794',mobile?9:15);line(ctx,railR,'#836288',mobile?8:14);
    line(ctx,railL,'#d0adc7',mobile?2:3);line(ctx,railR,'#b99ac0',mobile?2:3);
    ctx.restore();
    line(ctx,rim,'#373044',mobile?12:21);
    line(ctx,rim,'#846782',mobile?3:5);
    return open;
  }

  function rainWindow(ctx,g,time,lit,open) {
    const {x,y,rw:rx,rh:ry,mobile,research,sash}=g;
    const border=mobile?10:18;
    vignette(ctx,x,y,rx*1.86,ry*2.04,[[0,'#9781a476'],[.53,'#836b975e'],[.83,'#46395326'],[1,'#13111700']]);
    arch(ctx,x,y,rx+border*1.34,ry+border*1.43,.91);
    ctx.fillStyle='#1b1523';ctx.fill();
    arch(ctx,x,y,rx+border*.65,ry+border*.77,.87);
    const frame=ctx.createLinearGradient(x-rx,y-ry,x+rx,y+ry);
    frame.addColorStop(0,'#9c809e');frame.addColorStop(.43,'#584664');frame.addColorStop(1,'#c4a491');
    ctx.fillStyle=frame;ctx.fill();
    ctx.save();arch(ctx,x,y,rx,ry,.83);ctx.clip();
    const sky=ctx.createLinearGradient(0,y-ry,0,y+ry);
    sky.addColorStop(0,'#3e3560');sky.addColorStop(.47,'#676283');sky.addColorStop(1,'#8885a2');
    ctx.fillStyle=sky;ctx.fillRect(x-rx,y-ry,rx*2,ry*2);
    vignette(ctx,x-rx*.28,y-ry*.53,rx*.98,ry*.78,[[0,'#cabbd36a'],[.57,'#aa9cb63e'],[1,'#66557a00']]);
    ellipse(ctx,x-rx*.20,y-ry*.44,rx*.14,ry*.14,'#c4b8d6e0');
    for(let row=0;row<3;row++){
      const pts=[];const y0=y+ry*(.23+row*.17);
      for(let i=0;i<=24;i++){
        const u=i/24;
        pts.push([x-rx*1.17+u*rx*2.34,y0+ry*(Math.sin(u*Math.PI*2.1+row)*.13+Math.sin(u*8.1+row*.8)*.095+rand(i+row*31)*.055)]);
      }
      pts.push([x+rx*1.17,y+ry],[x-rx*1.17,y+ry]);
      poly(ctx,pts,['#4b455e','#38354d','#262438'][row]);
    }
    for(let i=0;i<19;i++){
      const tx=x-rx+rand(13+i*7)*rx*2,ty=y+ry*(.58+rand(i+83)*.26),tip=ry*(.11+rand(i*5+42)*.28);
      const b=tip*(.10+rand(i+71)*.12);const far=i%3===0;
      poly(ctx,[[tx,ty-tip],[tx+b*.58,ty-tip*.44],[tx+b,ty],[tx-b,ty],[tx-b*.52,ty-tip*.47]],far?'#38334d':'#272538');
    }
    for(let i=0;i<(mobile?34:56);i++){
      const f=rand(i*7+21),offset=rand(i*3+14) + time*(.000031+.000057*rand(i*2+21));
      const px=x-rx*1.08+f*rx*2.16,py=y-ry*1.13+(offset%1)*ry*2.18;
      const len=9+rand(i*11+21)*(mobile?21:31);
      const exposed=clamp((py-sash)/24)*research;
      ctx.globalAlpha=(.16+.34*rand(i*6+3))*(1-open*.41)*(1-.81*exposed);
      line(ctx,[[px,py],[px-len*.20,py+len]],'#dad0e8',i%7===0?3.4:1.65);
    }
    ctx.globalAlpha=1;
    const rail=mobile?7:12;
    line(ctx,[[x,y-ry],[x,y+ry*.86]],'#252133',rail*1.5);
    line(ctx,[[x+rail*.57,y-ry],[x+rail*.57,y+ry*.86]],'#9d8eaa',rail*.4);
    const sweep=ctx.createLinearGradient(0,sash,0,sash+ry*.55);
    sweep.addColorStop(0,'#20172ac0');sweep.addColorStop(1,'#25183500');
    ctx.fillStyle=sweep;ctx.fillRect(x-rx,sash,rx*2,ry*.55);
    const jamb=rx*(.91+.06*(1-research));
    line(ctx,[[x-jamb,sash],[x+jamb,sash]],'#30273e',rail*1.73);
    line(ctx,[[x-jamb,sash+rail*.47],[x+jamb,sash+rail*.47]],'#bf9fb7',rail*.57);
    const [hx,hy]=g.glassFoot;
    line(ctx,[[hx-rail*.83,hy+rail*.85],[hx+rail*.72,hy+rail*.85]],'#e2bda6',rail*.61);
    ctx.restore();
    round(ctx,x-rx-border,y+ry*.83,2*(rx+border),border,mobile?4:6,'#ad8a9e');
    round(ctx,x-rx-border*.8,y+ry*.83+border*.56,2*(rx+border*.8),border*.75,mobile?3:5,'#57495e');
    if(lit>.02) {
      vignette(ctx,x+rx*.56,y+ry*.49,rx*1.17,ry*.94,[[0,'#f1ba8140'],[1,'#d47c4700']]);
    }
  }

  function shell(ctx,g,lit) {
    const {W,H,mobile,floor}=g;
    const left=mobile?1:Math.max(295,g.x-660), wall=ctx.createLinearGradient(left,0,W*.95,floor);
    wall.addColorStop(0,'#0a090e');wall.addColorStop(.40,'#342b40');wall.addColorStop(.73,'#524159');wall.addColorStop(1,lit>.35?'#634858':'#392c42');
    ctx.fillStyle=wall;ctx.fillRect(0,0,W,H);
    const bend=mobile?34:445;
    poly(ctx,[[0,0],[bend,0],[bend+31,floor-29],[0,floor+38]],'#171320');
    const shade=ctx.createLinearGradient(bend-29,0,bend+92,0);
    shade.addColorStop(0,'#17132000');shade.addColorStop(.5,'#9d768a3d');shade.addColorStop(1,'#a98ab300');
    ctx.fillStyle=shade;ctx.fillRect(bend-30,0,128,floor);
    for(let i=0;i<6;i++){
      const y=(i+1)*floor/7;
      const trim=mobile?5:8;
      line(ctx,[[bend+25,y-12],[W,y+6]],i%2?'#b391aa41':'#30233992',trim*.78);
      line(ctx,[[bend+38,y-13],[W,y+5]],'#e0bea426',trim*.30);
    }
    for(let i=0;i<3;i++){
      const f=i/3, beam=mobile?11:24;
      const bx=mix(bend+54,W*1.04,.20+f*.80);
      line(ctx,[[bx-40,-20],[bx+19,floor+8]],i===0?'#482f45':'#49364d',beam);
      line(ctx,[[bx-35,-22],[bx+24,floor+8]],'#b381a16d',beam*.24);
    }
    const deck=ctx.createLinearGradient(0,floor,0,H);
    deck.addColorStop(0,'#564255');deck.addColorStop(.38,'#332737');deck.addColorStop(1,'#13111b');
    poly(ctx,[[0,floor+23],[W*.51,floor-15],[W,floor+17],[W,H],[0,H]],deck);
    line(ctx,[[0,floor+23],[W*.51,floor-15],[W,floor+17]],'#93748887',mobile?7:12);
    for(let i=-3;i<7;i++){
      const top=W*(.59+i*.040), base=W*(.59+i*.19);
      line(ctx,[[top,floor-6],[base,H+2]],'#241b296d',mobile?3:7);
      line(ctx,[[top+6,floor-3],[base+13,H]],'#b58b9950',mobile?2:4);
    }
    for(let i=1;i<=5;i++){
      const d=(i/5)**1.95*(H-floor);
      line(ctx,[[0,floor+d+28],[W*.58,floor+d-8],[W,floor+d+11]],'#b694a142',mobile?3.5:6);
    }
    etch(ctx,left,floor+20,W-left,Math.max(20,(H-floor)*.49),'#bf9298',.38,1);
  }

  function bench(ctx,g,light) {
    const {mobile,floor}=g;
    const x=mobile?79:586,y=floor-(mobile?33:57),w=mobile?134:252,h=mobile?62:101;
    ctx.save();ctx.globalAlpha=mobile?.95:.87;
    ellipse(ctx,x+w*.41,y+h*.99,w*.83,h*.33,'#110e18ae');
    round(ctx,x+13,y-h*.39,w-26,h*.88,h*.32,'#5d475c');
    round(ctx,x+26,y-h*.34,w-57,h*.72,h*.25,'#826078');
    round(ctx,x,y+h*.20,w,h*.56,h*.27,'#604558');
    round(ctx,x+13,y+h*.16,w-26,h*.41,h*.16,'#967188');
    round(ctx,x-2,y+h*.09,w*.15,h*.61,h*.15,'#795b71');
    round(ctx,x+w*.85,y+h*.11,w*.15,h*.58,h*.14,'#76516b');
    round(ctx,x+w*.55,y-h*.23,w*.29,h*.48,h*.12,light>.6?'#ad807d':'#846787');
    line(ctx,[[x+18,y+h*.74],[x+22,y+h*.98]],'#b58987',mobile?6:8);
    line(ctx,[[x+w-18,y+h*.72],[x+w-17,y+h*.99]],'#b58987',mobile?6:8);
    ctx.restore();
  }

  function cabinet(ctx,g,step,lit,time) {
    const {rx:x,ry:y,mobile,p,contact,throws}=g;
    const w=mobile?107:155,h=mobile?121:188;
    const focus=ease((p-.30)/.16)*(1-ease((p-.61)/.25));
    vignette(ctx,x-w*.11,y,w*1.52,h*.83,[[0,focus>.22?'#a779b33d':'#66456731'],[1,'#52375800']]);
    round(ctx,x-w*.55,y-h*.54,w*1.08,h*1.11,mobile?13:21,'#201a29');
    round(ctx,x-w*.51,y-h*.51,w*1.02,h*1.02,mobile?10:16,'#7c5b7d');
    round(ctx,x-w*.43,y-h*.46,w*.86,h*.84,mobile?8:11,'#302339');
    for(let i=0;i<4;i++){
      const yy=y-h*.35+h*.181*i;
      const powered=step>i;
      round(ctx,x-w*.36,yy,w*.72,h*.115,mobile?4:7,powered?'#805b70':'#59435c');
      round(ctx,x-w*.22,yy+h*.032,w*.13,h*.040,mobile?2:3,'#b496af');
      ellipse(ctx,x+w*.23,yy+h*.056,mobile?4:6,mobile?4:6,powered?'#ffc58e':'#9879b1');
      if(powered||focus>.24){
        const blink=powered?.6+.1*Math.sin(time*.002-i):focus*.42;
        vignette(ctx,x+w*.23,yy+h*.056,w*.37,h*.24,[[0,powered?'#edb08a55':'#9f75c273'],[1,'#8d629200']]);
        ctx.save();ctx.globalAlpha=blink;ellipse(ctx,x+w*.23,yy+h*.056,mobile?6:9,mobile?6:9,powered?'#f3bc90':'#c5add6');ctx.restore();
      }
    }
    const lower=y+h*.46;
    line(ctx,[[x-w*.24,lower],[x+w*.25,lower]],lit>.4?'#d7a67e':'#b08b9b',mobile?5:8);
    const [hinge,tip]=throws;
    const [hx,hy]=hinge,[tx,ty]=tip;
    const two=step>=3;
    ellipse(ctx,hx,hy,mobile?16:22,mobile?12:17,'#201622');
    line(ctx,[[hx+5,hy+8],[tx+8,ty+10]],'#17101dcf',mobile?18:26);
    line(ctx,[hinge,tip],'#644359',mobile?11:16);
    line(ctx,[[hx-2,hy-2],[tx-2,ty-2]],two?'#f4bf91':'#ca9bac',mobile?4.6:6.6);
    ellipse(ctx,tx,ty,mobile?8:12,mobile?7:10,two?'#ffe1ad':'#d8b2ca');
    ellipse(ctx,hx,hy,mobile?6:9,mobile?5.4:8,'#d1a793');
    const jaw=mobile?7:11,cx=x+w*.29,cy=y+h*.45;
    for(let i=0;i<2;i++){
      const upper=cy-jaw*(.48+1.30*(1-contact))-i*jaw*1.12;
      round(ctx,cx-i*jaw*1.46,upper,jaw*1.18,jaw*.73,mobile?2:3,two?'#e7ae81':'#bc929e');
    }
  }

  function desk(ctx,g,lit,time) {
    const {dx:x,dy:y,lx,ly,mobile,floor}=g;
    const w=mobile?219:390,b=mobile?24:38;
    const glow=.04*Math.sin(time*.0014)+.24+lit*.63;
    vignette(ctx,lx-4,y-4,w*.83,(mobile?159:249),[[0,'#e9a77b50'],[.28,'#be7d6d45'],[.70,'#71466a38'],[1,'#5d3d6200']]);
    ellipse(ctx,x,y+b*1.85,w*.61,b*1.20,'#140e18b3');
    round(ctx,x-w*.42,y-6,w*.80,b*1.29,mobile?8:13,'#513747');
    const top=ctx.createLinearGradient(x-w*.45,y-b,x+w*.53,y+9);
    top.addColorStop(0,'#795766');top.addColorStop(.53,'#b2867c');top.addColorStop(1,'#826272');
    poly(ctx,[[x-w*.56,y-b*.64],[x-w*.45,y-b*1.38],[x+w*.38,y-b*1.38],[x+w*.55,y-b*.40],[x+w*.45,y+b*.31],[x-w*.46,y+b*.31]],top);
    round(ctx,x-w*.54,y-1,w*1.08,b*.78,mobile?8:14,'#9d7379');
    round(ctx,x-w*.37,y+b*.69,w*.69,b*.53,mobile?4:8,'#5a4253');
    round(ctx,x-w*.32,y+b*1.16,b*.43,b*2.53,mobile?4:6,'#715165');
    round(ctx,x+w*.28,y+b*1.16,b*.41,b*2.53,mobile?4:6,'#66495e');
    for(let i=0;i<3;i++){
      const shift=i*(mobile?12:21), xx=x-w*.30+shift,by=y-b*.53-i*2;
      round(ctx,xx,by,w*.18,b*.33,mobile?3:6,['#856787','#c39789','#755978'][i]);
      line(ctx,[[xx+6,by+b*.24],[xx+w*.153,by+b*.24]],'#d7bcb2',mobile?2:3);
    }
    const cX=x-w*.13,cY=y-b*.73;
    ellipse(ctx,cX,cY+b*.12,b*.42,b*.12,'#654c61');
    round(ctx,cX-b*.235,cY-b*.40,b*.45,b*.59,mobile?3:4,'#cfafa3');
    ellipse(ctx,cX,cY-b*.38,b*.23,b*.090,'#644358');
    ctx.save();ctx.globalAlpha=.48-.11*Math.sin(time*.001);
    ctx.beginPath();ctx.moveTo(cX,cY-b*.48);
    ctx.bezierCurveTo(cX+6,cY-b*.76,cX-7,cY-b*.82,cX+2,cY-b*1.22);
    ctx.bezierCurveTo(cX+5,cY-b*1.40,cX-4,cY-b*1.46,cX+1,cY-b*1.71);
    ctx.strokeStyle='#dec6d7';ctx.lineWidth=mobile?2.7:3.8;ctx.stroke();ctx.restore();

    const lampHeight=y-ly,sw=mobile?41:63;
    ellipse(ctx,lx+sw*.30,y-b*.77,sw*.71,b*.25,'#604750');
    ellipse(ctx,lx+sw*.30,y-b*.85,sw*.63,b*.19,'#bf9a89');
    ctx.beginPath();ctx.moveTo(lx+sw*.34,y-b*.88);
    ctx.bezierCurveTo(lx+sw*.95,y-lampHeight*.54,lx+sw*1.06,ly-sw*.16,lx+sw*.27,ly-sw*.22);
    ctx.strokeStyle='#1d1621';ctx.lineWidth=mobile?15:23;ctx.stroke();
    ctx.strokeStyle='#ba9396';ctx.lineWidth=mobile?5:8;ctx.stroke();
    ctx.beginPath();ctx.moveTo(lx-sw,ly+sw*.39);
    ctx.quadraticCurveTo(lx-sw*.83,ly-sw*.44,lx,ly-sw*.47);
    ctx.quadraticCurveTo(lx+sw*.77,ly-sw*.36,lx+sw,ly+sw*.39);
    ctx.quadraticCurveTo(lx,ly+sw*.78,lx-sw,ly+sw*.39);
    ctx.closePath();
    const copper=ctx.createLinearGradient(lx,ly-sw*.40,lx,ly+sw*.53);
    copper.addColorStop(0,'#251c2b');copper.addColorStop(.61,'#332333');copper.addColorStop(1,'#765565');
    ctx.fillStyle=copper;ctx.fill();
    ctx.strokeStyle='#a78392';ctx.lineWidth=mobile?3.9:5.5;ctx.stroke();
    ellipse(ctx,lx,ly+sw*.43,sw*.94,sw*.17,'#f7cea4');
    ctx.save();ctx.globalAlpha=glow;
    const cone=ctx.createLinearGradient(lx,ly+sw*.39,lx-10,y+22);
    cone.addColorStop(0,'#ffe3ad');cone.addColorStop(.47,'#e7ad7f8c');cone.addColorStop(1,'#d47c8700');
    ctx.beginPath();ctx.moveTo(lx-sw*.78,ly+sw*.45);ctx.quadraticCurveTo(lx-sw*1.19,ly+lampHeight*.66,lx-sw*1.97,y+b*.74);
    ctx.quadraticCurveTo(lx,y+b*1.33,lx+sw*1.8,y+b*.56);
    ctx.quadraticCurveTo(lx+sw*1.14,ly+lampHeight*.74,lx+sw*.78,ly+sw*.45);ctx.closePath(); ctx.fillStyle=cone;ctx.fill();
    vignette(ctx,lx,ly+sw*.71,sw*1.38,sw*.86,[[0,'#ffdda9ed'],[.37,'#e2a68177'],[1,'#e2949700']]);
    ctx.restore();
  }

  function cable(ctx,g,step,lit) {
    const pts=g.wire,mobile=g.mobile;
    const [breakA,breakB]=wireGap(g);
    if(g.research>.01){
      line(ctx,g.grounded.map(([x,y],i)=>[x+(i>1?8:0),y+(i>1?8:0)]),'#100b16ab',mobile?11:19);
      const lift=ctx.createLinearGradient(0,breakA[1],0,g.grounded[3][1]+17);
      lift.addColorStop(0,'#bd94be36');lift.addColorStop(.64,'#9267a333');lift.addColorStop(1,'#57345000');
      ctx.fillStyle=lift;
      const left=Math.min(breakA[0],breakB[0])-(mobile?12:21);
      ctx.fillRect(left,breakA[1],Math.abs(breakA[0]-breakB[0])+(mobile?23:42),Math.max(0,g.grounded[3][1]-breakA[1]+18));
    }
    const runs=step>=1?[pts]:[pts.slice(0,4).concat([breakA]),[breakB,...pts.slice(4)]];
    const color=ctx.createLinearGradient(pts[0][0],pts[0][1],pts.at(-1)[0],pts.at(-1)[1]);
    color.addColorStop(0,lit>.23?'#f7c293':'#b7909b');
    color.addColorStop(.53,step>=3?'#dca28d':'#ab849c');
    color.addColorStop(1,'#634c6d');
    for(const run of runs){
      line(ctx,run,'#140f1b',mobile?11:17);
      line(ctx,run,color,mobile?4.5:7);
    }
    if(step<1){
      const spot=Math.max(.30*g.research,ease((g.p-.12)/.12)*(1-ease((g.p-.38)/.16)));
      if(spot>.02){
        ctx.save();ctx.globalAlpha=spot;
        vignette(ctx,breakA[0],breakA[1],mobile?30:46,mobile?24:34,[[0,'#dfb8e693'],[.55,'#a873b754'],[1,'#9d68a300']]);
        ellipse(ctx,breakA[0],breakA[1],mobile?5.5:7,mobile?4.5:6,'#e8c4dc');
        ellipse(ctx,breakB[0],breakB[1],mobile?3.5:4.5,mobile?3:4,'#be94a7');
        ctx.restore();
      }
    }
  }

  function paint(ctx,{width,height,progress=0,now=0,mobile=false,lit=0,step=0,reduced=false,arrivals}){
    if(!ctx||width<1||height<1) return null;
    const g=geometry(width,height,progress,mobile,arrivals,step), time=reduced?0:now;
    const {W,H}=g;
    ctx.save();ctx.scale(g.sx,g.sy);ctx.globalAlpha=1;ctx.lineCap='round';ctx.lineJoin='round';
    shell(ctx,g,clamp(lit));
    const open=roofRoom(ctx,g,time,clamp(lit));
    if(open>.02){
      ctx.save();ctx.globalAlpha=open;
      vignette(ctx,g.roof[0],g.floor-32,mobile?243:411,mobile?270:424,[[0,'#a78bd882'],[.48,'#8371bd48'],[1,'#4d437500']]);
      ctx.restore();
    }
    rainWindow(ctx,g,time,clamp(lit),open);
    bench(ctx,g,lit);
    cabinet(ctx,g,step,lit,time);
    desk(ctx,g,lit,time);
    cable(ctx,g,step,lit);
    const wash=ctx.createLinearGradient(0,0,mobile?0:W,mobile?H:0);
    if(mobile){
      wash.addColorStop(0,'#0a090e00');wash.addColorStop(.31,'#0a090e00');wash.addColorStop(.52,'#0a090e59');
      wash.addColorStop(.70,'#0a090ed9');wash.addColorStop(1,'#09090bf1');
    } else {
      wash.addColorStop(0,'#09090be9');wash.addColorStop(.30,'#09090bcc');wash.addColorStop(.48,'#09090b53');
      wash.addColorStop(.66,'#09090b00');wash.addColorStop(1,'#09090b06');
    }
    ctx.fillStyle=wash;ctx.fillRect(0,0,W,H);
    ctx.restore();
    return bookends(g);
  }

  window.OdysseyObservatory=Object.freeze({paint,layout:(width,height,progress=0,mobile=false,arrivals,step=0)=>bookends(geometry(width,height,progress,mobile,arrivals,step))});
})();
