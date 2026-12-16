// 산타 초월 연출. draw는 시간을 초 단위로 받아 투명 캔버스 위에 한 프레임을 그린다.
window.Ascension = (() => {
  const root = new URL('../assets/web/', document.currentScript.src);
  const modes={
    shadow:['그림자 분신술','산타'], drive:['오버드라이브','설치물'], traps:['죽음의 놀이터','함정'],
    wings:['산타 군단','산타 × 설치물'], mage:['마법사 산타','산타 × 함정'],
    factory:['산타 자동화 공장','설치물 × 산타'], loop:['무한동력','설치물 × 함정'],
    storm:['심판의 눈보라','함정 × 산타'], maze:['죽음의 미로','함정 × 설치물'],
    crown:['눈꽃의 왕관','공통']
  };
  // 산타 외형, 주력 문장, 보조 문장. 문장 순서는 기어·마법진·눈꽃·불꽃.
  const transformations={
    wings:[0,2,0],mage:[0,2,1],factory:[1,0,2],loop:[1,0,1],
    storm:[2,1,2],maze:[2,1,0],crown:[0,2,3]
  };
  const art = {};
  const bounds=[[0,211,514,599],[517,254,493,557],[1020,230,516,580]];
  let activeForm;
  function drawForm(c,form,x,y,size){
    if(form===undefined || !art.forms) return false;
    const [left,top,width,height]=bounds[form], dw=size*width/height;
    c.drawImage(art.forms,left,top,width,height,x-dw/2,y-size/2,dw,size);
    return true;
  }
  function drawHero(c,size){
    return drawForm(c,activeForm,0,-size/2,size);
  }
  // 반투명 배경 위에서도 검은 영역이 배경을 가리지 않도록 발광량을 알파로 분리.
  function lightMap(img){
    const map=document.createElement('canvas');
    map.width=img.width;map.height=img.height;
    const c=map.getContext('2d');
    c.drawImage(img,0,0);
    let pixels;
    try { pixels=c.getImageData(0,0,map.width,map.height); }
    catch { return img; } // file:// 미리보기에서는 원본으로 합성한다.
    const d=pixels.data;
    for(let i=0;i<d.length;i+=4){
      const a=Math.max(d[i],d[i+1],d[i+2]);
      d[i+3]=a;
      if(a)for(let k=i;k<i+3;k++)d[k]=255*d[k]/a;
    }
    c.putImageData(pixels,0,0);
    return map;
  }
  const duration = 4.6;
  const tau = Math.PI*2, gold='#ffbe42', ice='#4ceaff';
  const clamp=x=>Math.max(0,Math.min(1,x));
  const ease=x=>1-(1-clamp(x))**3;
  const random=i=>Math.abs(Math.sin(i*47.25+19)*8765)%1;
  async function load(mode){
    const paths={idle:'santa/santa_idle.webp', cheer:'santa/santa_cheer.webp'};
    if(transformations[mode]) paths.forms='santa/transcendence.png';
    paths.atlas='fx/ascension-atlas.png';
    if(['shadow','factory'].includes(mode)) paths.throw='santa/santa_throw.webp';
    if(['factory','loop'].includes(mode)) paths.captain='def/captain.webp';
    if(mode==='drive') paths.cannon='def/cannon.webp';
    if(['maze','traps','loop'].includes(mode)) paths.box='def/popbox_box.webp';
    if(['maze','traps'].includes(mode)) paths.jack='def/popbox_head.webp';
    if(mode==='crown') paths.ring='fx/ascension.png';
    await Promise.all(Object.entries(paths).map(async ([k,path])=>{
      if(art[k]) return;
      const img=new Image(); img.src=new URL(path,root);
      await img.decode(); art[k]=(k==='atlas'||k==='ring')?lightMap(img):img;
    }));
  }
  function draw(c,t,mode='crown',prior=''){
    const {width:w,height:h}=c.canvas;
    c.clearRect(0,0,w,h);
    const fade=clamp(t*5)*clamp((duration-t)*2.3);
    if(!fade) return;
    const recipe=transformations[mode==='crown'&&prior?prior:mode];
    const u=t-1.58, hit=ease(u*3), charge=clamp(t/1.58);
    const scale=Math.min(w/1280,h/720);
    c.save();
    c.fillStyle='rgba(3,7,30,'+(.87*fade)+')'; c.fillRect(0,0,w,h);
    const shake= u>0 ? 12*Math.exp(-10*u):0;
    c.translate(w/2+shake*Math.sin(u*135),h/2-38*scale+shake*Math.cos(u*107));
    c.scale(scale,scale);
    function glow(x,y,r,color,a){
      if(a<=0||r<=0)return;
      const g=c.createRadialGradient(x,y,0,x,y,r);
      g.addColorStop(0,color);g.addColorStop(1,color+'00');
      c.globalAlpha=clamp(a)*fade;c.fillStyle=g;c.fillRect(x-r,y-r,r*2,r*2);
    }
    function star(x,y,r,color,a){
      c.globalAlpha=clamp(a)*fade;c.fillStyle=color;c.beginPath();
      for(let j=0;j<8;j++){
        const b=j*tau/8,d=j%2?r*.18:r;
        c.lineTo(x+d*Math.cos(b),y+d*Math.sin(b)*1.4);
      }c.closePath();c.fill();
    }
    function santa(x,y,size,alpha,pose){
      const img=art[pose], width=size*img.width/img.height;
      c.globalAlpha=clamp(alpha)*fade;
      c.drawImage(img,x-width/2,y-size/2,width,size);
    }
    // 원화의 검은 여백은 screen 합성으로 제거한다. 좌표는 1254px 원본 기준.
    function seal(n,x,y,d,angle,alpha=1,tilt=1){
      if(d<=0 || alpha<=0)return;
      c.save();c.translate(x,y);c.scale(1,tilt);c.rotate(angle);
      c.globalCompositeOperation='screen';c.globalAlpha=clamp(alpha)*fade;
      c.drawImage(art.atlas,n%2?628:4,n<2?0:600,620,n<2?596:620,-d/2,-d/2,d,d);
      c.restore();
    }
    function prop(key,x,y,d,a=1){
      c.save();c.globalCompositeOperation='source-over';
      santa(x,y,d,a,key);c.restore();
    }
    function bolt(x,y,X,Y,color,k){
      c.save();c.globalAlpha=fade*clamp(k);c.shadowBlur=12;c.shadowColor=color;
      c.strokeStyle=color;c.lineWidth=5;c.beginPath();c.moveTo(x,y);
      for(let i=1;i<12;i++){
        const j=30*(random(i+Math.floor(t*15))-0.5);
        c.lineTo(x+(X-x)*i/12+j,y+(Y-y)*i/12-j);
      }
      c.lineTo(X,Y);c.stroke();c.lineWidth=1.6;c.strokeStyle='white';c.stroke();c.restore();
    }
    function special(){
      const pink='#e07aff',red='#ff6026';
      if(mode==='shadow'){
        seal(1,0,0,492*hit,-u,.65);
        for(let i=0;i<5;i++){
          const p=ease((u-.08*i)*2.2),a=i*tau/5-1.57+.18*Math.sin(u*3);
          const x=398*Math.cos(a)*p,y=180*Math.sin(a)*p-18;
          glow(x,y,110,pink,p*.8);seal(1,x,y+54,162*p,u*2,.9,.25);
          prop('throw',x,y,142,p*.95);
          const f=(u*1.5+i*.2)%1;
          glow(x+245*Math.cos(a)*f,y+160*Math.sin(a)*f,28,ice,p*(1-f));
        }
      }
      if(mode==='mage'){
        seal(1,0,0,510*hit,u*.45,.8);
        for(const s of [-1,1]){
          const x=310*s*hit,y=-32+Math.sin(u*4)*31*s;
          const f=(u*1.35+(s+1)*.25)%1;
          seal(s<0?2:3,x,y,243*hit,u*s*1.7);
          const color=s<0?ice:red;
          glow(x*f,y*f-106*Math.sin(f*Math.PI),52,color,hit);
          seal(1,x,145,290*hit,-u*s,.9,.35);
          bolt(x,y,x,145,color,Math.max(0,f-.5)*2);
        }
      }
      if(mode==='drive'||mode==='factory'){
        const factory=mode==='factory';
        seal(factory?2:3,0,0,525*hit,-u*2,.75);
        seal(0,0,0,410*hit,u*1.2);
        for(const s of [-1,1])for(let j=0;j<2;j++){
          const p=ease((u-.15*j)*3),x=s*(255+j*165)*p,y=40-j*118;
          const f=(u*2.6+j*.5)%1;
          seal(0,x,y,194*p,-u*2.7);
          prop(factory?'captain':'cannon',x,y+6,119*p,p);
          if(factory)prop('throw',x,y-89,85*p,p);
          const color=factory?ice:red;
          glow(x,y-70,58,color,(1-f)*p);
          for(let k=0;k<8;k++)star(x+s*f*208-s*k*5,y-70-f*148+k*3,11-k,color,p*(1-f));
        }
      }
      if(mode==='loop'){
        const pos=a=>[400*Math.sin(a)*hit,164*Math.sin(2*a)*hit];
        for(let i=0;i<180;i++){
          const a=i*tau/180,[x,y]=pos(a);
          star(x,y,4+3*Math.cos(5*a-u*12),i<90?gold:pink,hit);
        }
        for(let i=0;i<6;i++){
          const [x,y]=pos(u*2+i*tau/6);
          glow(x,y,63,i%2?pink:gold,hit);
        }
        for(const s of [-1,1]){
          seal(s<0?0:1,s*275,0,248*hit,s*u*2);
          prop(s<0?'captain':'box',s*275,0,110*hit);
        }
      }
      if(mode==='storm'){
        seal(2,0,-22,518*hit,u*.36,.92);
        for(let j=0;j<6;j++){
          const x=(j-2.5)*161, f=(u*1.6+j*.31)%1;
          seal(1,x,144,175*hit,u,.95,.34);
          const a=clamp(1-Math.abs(f-.67)*5)*hit;
          bolt(x+90,-345,x,144,ice,a);
          glow(x,128,119,ice,a);
          seal(2,x,122,135*a,u*2);
        }
        for(let i=0;i<68;i++){
          const f=(random(i)+u*(.55+random(i+5)*.5))%1;
          seal(2,random(i+13)*1340-550-f*202,f*615-332,12+24*random(i+7),u+i,hit*.85);
        }
      }
      if(mode==='traps'||mode==='maze'){
        const maze=mode==='maze';
        seal(1,0,0,478*hit,-u*.7,.7);
        for(let i=0;i<8;i++){
          const x=(i<4?-1:1)*(180+(i%4)*104);
          const y=(i%2?90:-77)+15*Math.sin(i+u*3);
          const f=(u*1.15+2-i*.115)%1,k=clamp(1-Math.abs(f-.42)*4);
          const a=ease((u-i*.05)*3);
          if(maze){
            const next=i===3?7:i===7?0:i+1;
            const X=(next<4?-1:1)*(180+next%4*104);
            bolt(x,y,X,next%2?90:-77,pink,a*.76);
            seal(0,x,y,146*a,u*(i%2?2:-2));
          }
          seal(1,x,y+51,168*a,-u,.95,.35);
          prop('box',x,y+19,72*a,a);
          prop('jack',x,y-20-k*66,66*k*a,k*a);
          seal(3,x,y-30,180*k*a,u*4,k);
          glow(x,y-28,68,red,k*a);
        }
      }
    }
    c.globalCompositeOperation='lighter';
    glow(0,0,350+hit*120,'#284fd2',.32+hit*.28);
    // 초월은 주력과 보조 문장이 양쪽에서 나타나고, 충돌할 때 갑옷을 입는다.
    const [form,primary,secondary]=recipe||[];
    const colors=[gold,'#ea74ff',ice,'#ff703a'];
    if(recipe && u<.28){
      const collapse=ease((charge-.67)/.33);
      const strength=ease(t*3)*(1-ease(u*4));
      const radius=1-collapse;
      c.save();
      c.globalCompositeOperation='lighter';
      // 중앙의 빛 기둥과 회전하는 소환진.
      c.scale(1,6);
      glow(0,0,58+48*Math.sin(charge*Math.PI),colors[primary],strength*.65);
      c.restore();
      seal(secondary,0,132*radius,780*strength,-t*1.7,.84*strength,.22);
      seal(primary,0,-12,470*strength,t*1.3,.29*strength);
      for(let j=0;j<50;j++){
        const a=tau*j/50+.13*t, r=215+random(j)*192;
        c.save();c.rotate(a);
        c.globalAlpha=fade*strength*(.25+.21*Math.sin(j+7*t));
        c.fillStyle=colors[j%2?primary:secondary];
        c.beginPath();c.moveTo(92*radius,0);c.lineTo(r,-2);c.lineTo(r+120,5);c.fill();c.restore();
      }
      for(const s of [-1,1]){
        const index=s<0?primary:secondary;
        const x=s*(290+170*(1-ease(t*2)))*radius;
        const y=s*54*Math.sin(4*t)*radius;
        const d=268*strength*(.36+.64*radius);
        glow(x,y,d*.72,colors[index],.47);
        seal(index,x,y,d,s*t*2.5);
        for(let i=0;i<7;i++){
          const a=t*3*s+i*tau/7;
          star(x+d*.53*Math.cos(a),y+d*.53*Math.sin(a),7+3*Math.sin(i+t*9),'#fff5be',strength);
        }
        if(charge>.52)bolt(x,y,0,0,colors[index],strength*clamp((charge-.52)*6));
      }
    }
    // 두 궤도가 수축하면서 한 점에서 만난다.
    if(u<.08) for(let side=0;side<2;side++){
      const color=recipe?colors[side?secondary:primary]:side?ice:gold;
      for(let i=46;i>=0;i--){
        const p=clamp(charge-i*.0036), angle=side*Math.PI+p*p*10+p*2;
        const r=480*(1-p**3);
        const x=r*Math.cos(angle),y=r*.49*Math.sin(angle);
        const k=1-i/47;
        glow(x,y,6+31*k,color,k*.55);
        star(x,y,2+9*k,'#ffffff',k);
        if(!i)glow(x,y,82,color,.8);
      }
    }
    for(let i=0;i<152;i++){
      const p=(random(i)+t*.42)%1,b=i*2.4+t*.15;
      const r=90+510*p;
      star(r*Math.cos(b),r*.68*Math.sin(b),1+random(i+3)*3,i%2?ice:gold,Math.sin(p*Math.PI)*.65);
    }
    if(u>=0){
      for(let j=0;j<3;j++){
        const p=(u-j*.105)/.77;
        if(p<0||p>1)continue;
        c.globalAlpha=(1-p)*fade;c.lineWidth=1+9*(1-p);
        c.strokeStyle=j===1?gold:ice;c.beginPath();c.arc(0,0,640*ease(p),0,tau);c.stroke();
      }
      for(let i=0;i<125;i++){
        const p=clamp(u/(.55+random(i)*1.8)),b=i*2.4;
        const r=(180+random(i+7)*570)*ease(p),x=r*Math.cos(b),y=r*Math.sin(b)+p*p*85;
        c.globalAlpha=(1-p)*fade;c.strokeStyle=i%2?ice:gold;c.lineWidth=1+random(i)*3;
        c.beginPath();c.moveTo(x,y);c.lineTo(x+Math.cos(b)*110*(1-p)**6,y+Math.sin(b)*110*(1-p)**6);c.stroke();
        star(x,y,random(i+13)*8,'#fff9c7',1-p);
      }
      if(mode==='crown'){
        const size=550*hit+32*Math.sin(10*u)*Math.exp(-2*u)+7*Math.sin(4*u);
        c.globalCompositeOperation='screen';c.globalAlpha=hit*fade;
        c.drawImage(art.ring,-size/2,-size*.47,size,size);
      }else if(mode==='wings'){
        for(const side of [-1,1])for(let j=0;j<11;j++){
          const p=ease((u-j*.036)*2.6);
          c.save();c.scale(side,1);c.translate(32,24);
          c.rotate(-1.42+p*(.82+j*.116)+.06*Math.sin(t*5+j*.25));
          const l=(490-j*26)*p;
          c.globalAlpha=.82*fade*p;
          const g=c.createLinearGradient(0,0,l,0);
          g.addColorStop(0,'#654fff');g.addColorStop(.77,ice);g.addColorStop(1,'#ffffff');
          c.fillStyle=g;c.beginPath();c.moveTo(0,0);c.lineTo(l*.62,-23);c.lineTo(l,0);c.lineTo(l*.67,12);c.fill();
          c.strokeStyle='#fff8cc';c.lineWidth=2;c.stroke();
          star(l,0,7+4*Math.sin(j+t*8),gold,p);c.restore();
        }
        for(let j=1;j<=2;j++)for(const side of [-1,1]){
          const p=ease((u-.14*j)*2.8),x=side*j*147*p,y=42+j*24+8*Math.sin(5*t+j);
          glow(x,y,102,ice,p*.6);
          c.globalCompositeOperation='source-over';
          santa(x,y,164-j*19,p*.88,'cheer');c.globalCompositeOperation='lighter';
        }
      }else special();
    }
    c.globalCompositeOperation='source-over';
    if(recipe && u>=0){
      const reveal=ease(u*4);
      const size=158+138*reveal+46*Math.sin(reveal*Math.PI);
      const y=-9+6*Math.sin(t*4)-20*Math.sin(reveal*Math.PI);
      c.globalCompositeOperation='lighter';
      glow(0,y,198,colors[primary],.52);
      c.globalCompositeOperation='source-over';
      c.globalAlpha=fade;
      c.shadowColor='#100729';c.shadowBlur=12;
      // 세 캐릭터 원화에서 투명 여백을 제외한 범위만 사용한다.
      drawForm(c,form,0,y,size);
      c.shadowBlur=0;c.globalCompositeOperation='lighter';
      const gemX=[8,11,4][form],gemY=y+[0,-9,-12][form];
      const pulse=.5+.5*Math.cos(u*6);
      glow(gemX,gemY,22+25*pulse,form===1?gold:ice,.85);
      star(gemX,gemY,5+11*pulse,'#fffbea',.94);
      for(let i=0;i<32;i++){
        const p=(random(i)+u*.52)%1;
        const x=(i%2?1:-1)*(124+random(i+7)*110+18*Math.sin(i+t*3));
        star(x,185-374*p,3+6*random(i+11),colors[i%2?primary:secondary],Math.sin(p*Math.PI));
      }
    }else{
      santa(0,6*Math.sin(5*t)-24*Math.sin(hit*Math.PI),160+hit*68-42*charge*(1-hit),1,u<0?'idle':'cheer');
    }
    c.globalCompositeOperation='lighter';
    const flash=Math.exp(-Math.abs(u)*9);
    glow(0,0,200+flash*540,'#fff7dd',flash*1.45);
    c.save();c.scale(1,.045);glow(0,0,790,'#fff3af',flash);c.restore();
    const label=ease((u-.43)*3);
    if(label){
      c.globalCompositeOperation='source-over';c.globalAlpha=label*fade;
      c.textAlign='center';c.shadowColor='#070820';c.shadowBlur=12;
      c.translate(0,298+26*(1-label));
      c.fillStyle=recipe?'#ffda71':'#9cfaff';
      c.font=recipe?'900 24px sans-serif':'bold 18px sans-serif';
      c.fillText(mode==='crown'&&prior?'✧  신 격 화  ✧':recipe?'✧  ✦  초   월  ✦  ✧':'✦   각   성   ✦',0,-51);
      c.font='900 44px "Apple SD Gothic Neo", sans-serif';c.fillStyle='#ffe49b';
      c.fillText(modes[mode][0],0,0);
    }
    c.restore();
  }
  async function play(mode='crown',parent=document.body,prior=''){
    await load(mode);
    const canvas=document.createElement('canvas');
    canvas.style.cssText='position:absolute;inset:0;width:100%;height:100%;z-index:9999;pointer-events:auto';
    const ratio=Math.min(2,1920/parent.clientWidth);
    canvas.width=parent.clientWidth*ratio;canvas.height=parent.clientHeight*ratio;
    parent.append(canvas);
    const c=canvas.getContext('2d');
    return new Promise(resolve=>{
      const start=performance.now();
      function frame(now){
        const t=Math.max(0,(now-start)/1000);
        if(t>=duration){if(mode!=="crown"||activeForm===undefined)activeForm=transformations[mode]?.[0];canvas.remove();resolve();return;}
        draw(c,t,mode,prior);requestAnimationFrame(frame);
      }
      requestAnimationFrame(frame);
    });
  }
  function restore(mode){
    activeForm=transformations[mode]?.[0];
    if(activeForm!==undefined)load(mode).catch(()=>{activeForm=undefined;});
  }
  return {restore,modes,drawHero,load,draw,play,duration};
})();
