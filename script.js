// V9 - mobile-first: một vòng render Canvas, không animation DOM liên tục.
// Không cần framework/CDN. Các hình trang trí được tái sử dụng từ HTML.
const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
const canvas = document.getElementById("fireworks");
const ctx = canvas.getContext("2d", {alpha:true});
const moon = document.querySelector(".moon");
const giftModal = document.getElementById("giftModal");
const letter = document.getElementById("wishText");
const hint = document.querySelector(".ornament");
const root = document.documentElement;
let mobile = matchMedia("(max-width: 768px), (pointer: coarse)").matches;
let width=1,height=1,quality=1, running=false,frameId=0,last=0,next=0;
let elapsedScene=0,nextRocket=0,nextMeteor=0,nextMoon=0, moonRect=null;
let clouds=[], petals=[], stars=[], particles=[], rockets=[], meteor=null;
let cloudSprites=null, cloudMask=null, lastMoon=-1, statsTime=0, statsFrames=0;
let drawCount=0, renderFPS=0, resizeTimer, slowWindows=0;
const colors=["#FFD700","#FF4D6D","#00E5FF","#FF8C00","#C77DFF","#00FF99","#FFFFFF","#FF69B4"];
const spriteMap=new Map();
const random=(a,b)=>a+Math.random()*(b-a);
function sprite(color) {
    if(!spriteMap.has(color)){
        const c=document.createElement("canvas");c.width=c.height=20;
        const g=c.getContext("2d"), grad=g.createRadialGradient(10,10,0,10,10,10);
        grad.addColorStop(0,"#fff9e2");grad.addColorStop(.27,color);
        grad.addColorStop(.6,color+"88");grad.addColorStop(1,color+"00");
        g.fillStyle=grad;g.fillRect(0,0,20,20);spriteMap.set(color,c);
    }
    return spriteMap.get(color);
}
const petalSprites=Array.from({length:16},(_,i)=>{
    const c=document.createElement("canvas");c.width=c.height=48;
    const g=c.getContext("2d");
    g.translate(24,24);g.rotate(i*Math.PI/8);g.scale(.42+.58*Math.abs(Math.cos(i*Math.PI/8)),1);
    const gr=g.createLinearGradient(-10,-14,10,16);
    gr.addColorStop(0,"#ffe0dd");gr.addColorStop(.45,"#ffa2b9");gr.addColorStop(1,"#d34678");
    g.fillStyle=gr;g.beginPath();g.moveTo(0,-10);
    g.bezierCurveTo(-19,-24,-22,6,-2,18);g.bezierCurveTo(17,6,17,-23,0,-10);g.fill();
    return c;
});
function loadClouds(){
    const symbol=document.getElementById("asianCloud");
    if(!symbol)return;
    const defs=symbol.parentElement;
    const gradients=[...defs.children].filter(el=>el!==symbol).map(el=>el.outerHTML).join("");
    const svg='<svg xmlns="http://www.w3.org/2000/svg" width="400" height="160" viewBox="0 0 400 160"><defs>'+gradients+'</defs>'+symbol.innerHTML+'</svg>';
    const img=new Image();
    img.onload=()=>{
        cloudSprites=[false,true].map(flip=>{
            const c=document.createElement("canvas");c.width=400;c.height=160;
            const g=c.getContext("2d");
            if(flip){g.translate(400,0);g.scale(-1,1);}
            g.drawImage(img,0,0);return c;
        });
        const mask=document.createElement("canvas");mask.width=400;mask.height=160;
        const g=mask.getContext("2d");
        if(typeof Path2D!=="undefined"){
            g.fill(new Path2D(symbol.querySelector("path").getAttribute("d")));
            cloudMask=g.getImageData(0,0,400,160).data;
        }
        root.classList.add("canvas-clouds");drawScene();
    };
    // Fallback: nếu tải sprite thất bại, các mây SVG tĩnh vẫn hiển thị.
    img.src="data:image/svg+xml;charset=utf-8,"+encodeURIComponent(svg);
}
function prepareScene(){
    width=window.innerWidth;height=window.innerHeight;
    mobile=matchMedia("(max-width: 768px), (pointer: coarse)").matches;
    moonRect=moon.getBoundingClientRect();
    clouds=[...document.querySelectorAll(".sky-cloud")].map((el,i)=>{
        const r=el.getBoundingClientRect();
        return {x:r.left,y:r.top,w:r.width,h:r.height,opacity:Number(getComputedStyle(el).opacity),
            flip:el.matches(".cloud-right,.cloud-small-right,.cloud-extra-right"),
            phase:i*1.7,period:[18,22,25,20,24,19][i]||22,sx:r.left,sy:r.top};
    });
    stars=Array.from({length:mobile?46:90},()=>({x:Math.random()*width,y:Math.random()*height,r:random(.6,1.7),a:random(.28,.86)}));
    // Sao nền tĩnh, tự động vẽ lại chỉ khi kích thước màn hình thay đổi.
    const base=document.createElement("canvas");base.width=width;base.height=height;
    const g=base.getContext("2d");g.fillStyle="white";
    for(const s of stars){
        g.globalAlpha=s.a;g.fillRect(s.x,s.y,s.r*1.4,s.r*1.4);
    }
    const sky=document.getElementById("stars");sky.replaceChildren(base);
    base.style.cssText="display:block;width:100%;height:100%;";
    petals=Array.from({length:mobile?6:12},(_,i)=>({
        offset:i/(mobile?6:12),duration:random(10,15),phase:Math.random(),
        x:random(0,1.6),size:random(18,30),drift:random(1.1,1.6)
    }));
    resizeBuffer();
    drawScene();
}
function resizeBuffer(){
    // Giới hạn số pixel thay vì dùng devicePixelRatio 2/3 của điện thoại.
    const maxPixels=mobile?145000:380000;
    const scale=Math.min(mobile?.72:.9,Math.sqrt(maxPixels/(width*height)))*quality;
    canvas.width=Math.max(1,Math.round(width*scale));
    canvas.height=Math.max(1,Math.round(height*scale));
    ctx.setTransform(canvas.width/width,0,0,canvas.height/height,0,0);
}
function createExplosion(x,y,color=colors[Math.floor(Math.random()*colors.length)],heart=false){
    if(!running||reduced)return;
    const n=Math.max(18,Math.round((heart?60:mobile?35:65)*quality));
    const im=sprite(color);
    for(let i=0;i<n;i++){
        const a=heart?i/n*Math.PI*2:random(0,Math.PI*2),speed=random(55,260);
        let vx=Math.cos(a)*speed,vy=Math.sin(a)*speed;
        if(heart){vx=16*Math.sin(a)**3*12;vy=-(13*Math.cos(a)-5*Math.cos(2*a)-2*Math.cos(3*a)-Math.cos(4*a))*12;}
        particles.push({x,y,vx,vy,life:random(.7,1.5),age:0,size:random(4,8),im});
    }
    const limit=Math.floor((mobile?155:310)*quality);
    if(particles.length>limit)particles.splice(0,particles.length-limit);
}
function launchRandomRocket(){
    if(!running||rockets.length>=(mobile?2:4))return;
    const x=random(width*.08,width*.92),y=random(height*.10,height*.53);
    const color=colors[Math.floor(Math.random()*colors.length)];
    rockets.push({x,y:height,target:y,speed:random(470,650),color,im:sprite(color)});
}
function update(dt){
    elapsedScene+=dt;
    if(elapsedScene>nextRocket){launchRandomRocket();nextRocket=elapsedScene+(mobile?1.65:1.15)/quality;}
    if(elapsedScene>nextMeteor){meteor={x:random(-width*.1,width*.55),y:random(0,height*.28),age:0};nextMeteor=elapsedScene+random(4,7);}
    if(meteor){meteor.age+=dt;meteor.x+=dt*230;meteor.y+=dt*105;if(meteor.age>1.5)meteor=null;}
    for(let i=rockets.length-1;i>=0;i--){
        const r=rockets[i];r.y-=r.speed*dt;
        if(r.y<=r.target){createExplosion(r.x,r.target,r.color);rockets[i]=rockets[rockets.length-1];rockets.pop();}
    }
    const drag=Math.exp(-1.0*dt);
    for(let i=particles.length-1;i>=0;i--){
        const p=particles[i];p.age+=dt;
        if(p.age>=p.life){particles[i]=particles[particles.length-1];particles.pop();continue;}
        p.x+=p.vx*dt;p.y+=p.vy*dt;p.vx*=drag;p.vy=p.vy*drag+45*dt;
    }
}
function moonLight(){
    if(!cloudMask||!moonRect||!cloudSprites)return;
    // Dùng tọa độ đã lưu, không query layout trong vòng animation.
    let sum=0,total=0;
    for(let i=0;i<5;i++)for(let j=0;j<5;j++){
        const u=(i+.5)/5,v=(j+.5)/5;if((u-.5)**2+(v-.5)**2>.25)continue;
        const x=moonRect.left+u*moonRect.width,y=moonRect.top+v*moonRect.height;
        let open=1;
        for(const c of clouds){
            let mx=(x-c.sx)/c.w*400;const my=(y-c.sy)/c.h*160;
            if(c.flip)mx=400-mx;
            const ix=Math.floor(mx),iy=Math.floor(my);
            if(ix>=0&&ix<400&&iy>=0&&iy<160)open*=1-(cloudMask[(iy*400+ix)*4+3]/255)*Math.min(1,c.opacity*1.4);
        }
        sum+=1-open;total++;
    }
    const dim=Math.round(sum/total*12)/12;
    if(dim!==lastMoon){lastMoon=dim;moon.style.opacity=String(1-dim*.5);}
}
function drawScene(){
    if(!ctx)return;
    ctx.globalAlpha=1;ctx.clearRect(0,0,width,height);
    if(cloudSprites)for(const c of clouds){
        const wave=(1+Math.sin(elapsedScene*Math.PI*2/c.period+c.phase))/2;
        c.sx=c.x+(c.flip?-1:1)*(mobile?44:60)*wave;
        c.sy=c.y+Math.sin(elapsedScene*.42+c.phase)*3;
        ctx.globalAlpha=c.opacity;
        ctx.drawImage(cloudSprites[c.flip?1:0],c.sx,c.sy,c.w,c.h);
    }
    if(reduced){ctx.globalAlpha=1;return;}
    ctx.fillStyle="#fff6d4";
    // Một ít sao lấp lánh trên lớp Canvas; không tạo thêm HTML.
    for(let i=0;i<Math.min(8,stars.length);i++){
        const s=stars[i];ctx.globalAlpha=.12+.45*(1+Math.sin(elapsedScene*1.7+i))/2;
        if(moonRect&&s.x>=moonRect.left&&s.x<=moonRect.right&&s.y>=moonRect.top&&s.y<=moonRect.bottom)continue;
        ctx.fillRect(s.x,s.y,2,2);
    }
    if(meteor){
        ctx.globalAlpha=Math.sin(Math.min(1,meteor.age/1.5)*Math.PI)*.8;
        ctx.strokeStyle="#f5e4b0";ctx.lineWidth=1.3;ctx.beginPath();
        ctx.moveTo(meteor.x-45,meteor.y-20);ctx.lineTo(meteor.x,meteor.y);ctx.stroke();
    }
    for(const c of petals){
        const t=(elapsedScene/c.duration+c.phase)%1;
        const x=((c.x+1.6-c.drift*t)%1.7)*width-width*.15;
        const y=-30+t*(height+60),i=Math.floor((elapsedScene*3+c.offset*16)%16);
        ctx.globalAlpha=.62*Math.min(1,t*10,(1-t)*8);
        ctx.drawImage(petalSprites[i],x-c.size/2,y-c.size/2,c.size,c.size);
    }
    for(const r of rockets){ctx.globalAlpha=.85;ctx.drawImage(r.im,r.x-3,r.y-5,6,28);}
    for(const p of particles){
        ctx.globalAlpha=Math.max(0,1-p.age/p.life);
        ctx.drawImage(p.im,p.x-p.size/2,p.y-p.size/2,p.size,p.size);
    }
    ctx.globalAlpha=1;
    // Núi giữ dạng SVG tĩnh để nét vàng luôn sắc nét.
}
function animate(now){
    if(!running)return;
    frameId=requestAnimationFrame(animate);
    if(!last){last=now;next=now;}
    if(now+1<next)return;
    const interval=1000/(mobile?30:45);
    const dt=Math.min(.12,Math.max(0,(now-last)/1000));last=now;
    next+=interval;
    if(next<now-interval)next=now+interval;
    update(dt);drawScene();drawCount++;
    if(elapsedScene>nextMoon){moonLight();nextMoon=elapsedScene+.35;}
    if(!statsTime)statsTime=now;
    statsFrames++;
    if(now-statsTime>=2200){
        renderFPS=statsFrames*1000/(now-statsTime);
        const target=mobile?30:45;
        slowWindows=renderFPS<target*.78?slowWindows+1:0;
        if(slowWindows>=1&&quality>.55){quality=Math.max(.55,quality-.15);resizeBuffer();slowWindows=0;}
        statsFrames=0;statsTime=now;
    }
}
function syncAnimation(){
    const pause=reduced||document.hidden||giftModal.open||!ctx;
    if(pause){running=false;cancelAnimationFrame(frameId);return;}
    if(!running){running=true;last=0;next=0;statsTime=0;statsFrames=0;frameId=requestAnimationFrame(animate);}
}
function updateHint(){
    const text=letter.scrollHeight-letter.scrollTop-letter.clientHeight>2?"Cuộn để đọc tiếp ↓":"✧";
    if(hint.textContent!==text)hint.textContent=text;
}
function fireworksShow(){
    for(let i=0;i<(mobile?3:5);i++)setTimeout(launchRandomRocket,i*320);
}
let newYearDone=false, newYearTimer;
function scheduleNewYear(){
    clearTimeout(newYearTimer);
    if(newYearDone||document.hidden)return;
    const wait=new Date("2027-01-01T00:00:00+07:00").getTime()-Date.now();
    if(wait<=0){newYearDone=true;fireworksShow();}
    else newYearTimer=setTimeout(scheduleNewYear,Math.min(wait,2147483647));
}
function initScene(){
    if(!ctx)return;
    prepareScene();loadClouds();syncAnimation();scheduleNewYear();
    window.addEventListener("resize",()=>{clearTimeout(resizeTimer);resizeTimer=setTimeout(prepareScene,180);});
    document.addEventListener("visibilitychange",()=>{syncAnimation();scheduleNewYear();});
}
document.getElementById("openGift").addEventListener("click",()=>{
    giftModal.showModal();letter.scrollTop=0;syncAnimation();requestAnimationFrame(updateHint);
});
document.getElementById("closeGift").onclick=()=>giftModal.close();
giftModal.addEventListener("click",event=>{
    if(event.target!==giftModal)return;
    const r=giftModal.getBoundingClientRect();
    if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom)giftModal.close();
});
giftModal.addEventListener("close",syncAnimation);
letter.addEventListener("scroll",updateHint,{passive:true});
if(typeof ResizeObserver!=="undefined")new ResizeObserver(updateHint).observe(letter);
let clickTimer;
document.addEventListener("click",event=>{
    if(event.target.closest("button,dialog")||!running)return;
    clearTimeout(clickTimer);
    if(event.detail<=1)clickTimer=setTimeout(()=>createExplosion(event.clientX,event.clientY),220);
});
document.addEventListener("dblclick",event=>{
    if(event.target.closest("button,dialog")||!running)return;
    clearTimeout(clickTimer);createExplosion(event.clientX,event.clientY,"#FF4D6D",true);
});
document.addEventListener("keydown",event=>{
    if(event.code==="Space"&&!event.repeat&&!event.target.closest("button,dialog")&&running){event.preventDefault();fireworksShow();}
});
// Chỉ dùng để đo tại máy, không gửi dữ liệu ra mạng.
function getEffectStats(){return {renderFPS,drawCount,quality,particles:particles.length,buffer:[canvas.width,canvas.height],running};}

// Trang trí đèn lồng và dây pháo (tạo một lần).
document.querySelectorAll(".hanging-lantern")
    .forEach(lantern => {

        lantern.innerHTML = `
            <div class="lantern-rope"></div>

            <div class="lantern-cap"></div>

            <div class="lantern-body">
                <div class="lantern-symbol">
                    <span>福</span>
                </div>
            </div>

            <div class="lantern-cap"></div>

            <div class="lantern-bead"></div>

            <div class="lantern-tassel"></div>
        `;
    });


// ========================================
// TẠO DÂY PHÁO
// ========================================

document.querySelectorAll(".firecracker-string")
    .forEach(container => {

        const rope = document.createElement("div");

        rope.className = "cracker-rope";

        container.appendChild(rope);

        const group = document.createElement("div");

        group.className = "cracker-group";

        // Số lượng quả pháo
        const crackerCount = 12;

        // Khoảng cách giữa từng quả
        const spacing = 15;

        group.style.height =
            (crackerCount * spacing + 15) + "px";

        for (let i = 0; i < crackerCount; i++) {

            const cracker = document.createElement("div");

            cracker.className = "cracker";

            cracker.style.top =
                (i * spacing) + "px";

            group.appendChild(cracker);
        }

        const spark = document.createElement("div");

        spark.className = "cracker-spark";

        group.appendChild(spark);

        container.appendChild(group);
    });


initScene();
