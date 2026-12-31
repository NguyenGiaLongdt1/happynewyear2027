// Sprite batch renderer: WebGL if available; Canvas 2D at original resolution otherwise.
function createSkyRenderer(element) {
    const attrs={alpha:true,premultipliedAlpha:true,antialias:false,depth:false,stencil:false,preserveDrawingBuffer:false,powerPreference:"high-performance"};
    let canvas=element,gl=null;
    try{gl=canvas.getContext("webgl",attrs)||canvas.getContext("experimental-webgl",attrs);}catch(e){}
    function fallback() {
        if(gl){const fresh=canvas.cloneNode(false);canvas.replaceWith(fresh);canvas=fresh;try{gl.getExtension("WEBGL_lose_context")?.loseContext();}catch(e){}gl=null;}
        const g=canvas.getContext("2d",{alpha:true});
        let w=1,h=1,dirty=null,area=null,sx=1,sy=1;
        function mark(l,t,r,b){l=Math.floor(l)-2;t=Math.floor(t)-2;r=Math.ceil(r)+2;b=Math.ceil(b)+2;if(!area)area=[l,t,r,b];else{area[0]=Math.min(area[0],l);area[1]=Math.min(area[1],t);area[2]=Math.max(area[2],r);area[3]=Math.max(area[3],b);}}
        return {kind:"Canvas2D",canvas,clouds:false,
            resize(x,y){w=x;h=y;const d=Math.min(window.devicePixelRatio||1,2,Math.sqrt(2100000/(x*y)));canvas.width=Math.max(1,Math.round(x*d));canvas.height=Math.max(1,Math.round(y*d));sx=canvas.width/w;sy=canvas.height/h;g.setTransform(sx,0,0,sy,0,0);dirty=null;},
            begin(){if(dirty)g.clearRect(dirty[0],dirty[1],dirty[2]-dirty[0],dirty[3]-dirty[1]);area=null;},
            draw(img,x,y,ww,hh,a){
                if(!img||a<=0||x+ww<0||y+hh<0||x>w||y>h)return;
                g.globalAlpha=a;g.drawImage(img,x,y,ww,hh);
                mark(x,y,x+ww,y+hh);
            },
            // Rotated, tapered sprite: one draw per firework spark.
            streak(img,x,y,len,thick,dx,dy,a){
                if(a<=0||x+len<0||x-len>w||y+len<0||y-len>h)return;
                g.globalAlpha=a;
                g.setTransform(sx*dx,sy*dy,-sx*dy,sy*dx,sx*x,sy*y);
                g.drawImage(img,-len+thick*.5,-thick*.5,len,thick);
                const tx=x-dx*len,ty=y-dy*len;
                mark(Math.min(x,tx)-thick,Math.min(y,ty)-thick,Math.max(x,tx)+thick,Math.max(y,ty)+thick);
            },
            end(){g.setTransform(sx,0,0,sy,0,0);g.globalAlpha=1;dirty=area;}
        };
    }
    if(!gl)return fallback();
    try{
        const debug=gl.getExtension("WEBGL_debug_renderer_info");
        const name=debug?gl.getParameter(debug.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER);
        if(/swiftshader|llvmpipe|softpipe|software rasterizer/i.test(name))return fallback();
    }catch(e){}
    try{
        function compile(type,source){
            const shader=gl.createShader(type);gl.shaderSource(shader,source);gl.compileShader(shader);
            if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(shader));
            return shader;
        }
        const vs=compile(gl.VERTEX_SHADER,`attribute vec2 a_pos;attribute vec2 a_uv;attribute float a_alpha;
            uniform vec2 u_size;varying vec2 v_uv;varying float v_alpha;
            void main(){vec2 p=a_pos/u_size*2.0-1.0;gl_Position=vec4(p.x,-p.y,0.0,1.0);v_uv=a_uv;v_alpha=a_alpha;}`);
        const fs=compile(gl.FRAGMENT_SHADER,`precision mediump float;uniform sampler2D u_atlas;
            varying vec2 v_uv;varying float v_alpha;
            void main(){gl_FragColor=texture2D(u_atlas,v_uv)*v_alpha;}`);
        const program=gl.createProgram();gl.attachShader(program,vs);gl.attachShader(program,fs);gl.linkProgram(program);
        if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw new Error(gl.getProgramInfoLog(program));
        gl.useProgram(program);
        const vert=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,vert);
        const data=new Float32Array(4096*6*5);
        gl.bufferData(gl.ARRAY_BUFFER,data.byteLength,gl.DYNAMIC_DRAW);
        for(const [name,size,offset] of [["a_pos",2,0],["a_uv",2,8],["a_alpha",1,16]]){
            const loc=gl.getAttribLocation(program,name);gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,size,gl.FLOAT,false,20,offset);
        }
        const uSize=gl.getUniformLocation(program,"u_size");
        const atlas=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,atlas);
        const W=2048,H=1024;
        if(gl.getParameter(gl.MAX_TEXTURE_SIZE)<W)throw new Error("Texture size insufficient");
        gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true);
        gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,W,H,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
        gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
        gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);gl.clearColor(0,0,0,0);
        const slots=new Map();let ax=2,ay=2,rowH=0,n=0,ww=1,hh=1;
        function slot(img){
            if(slots.has(img))return slots.get(img);
            const w=img.width,h=img.height;
            if(ax+w+2>W){ax=2;ay+=rowH+4;rowH=0;}
            if(ay+h+2>H)return null;
            gl.texSubImage2D(gl.TEXTURE_2D,0,ax,ay,gl.RGBA,gl.UNSIGNED_BYTE,img);
            const v=[ax/W,ay/H,(ax+w)/W,(ay+h)/H];slots.set(img,v);ax+=w+4;rowH=Math.max(rowH,h);return v;
        }
        function point(x,y,u,v,a){data[n++]=x;data[n++]=y;data[n++]=u;data[n++]=v;data[n++]=a;}
        return {kind:"WebGL",canvas,clouds:true,
            resize(x,y){
                ww=x;hh=y;const max=gl.getParameter(gl.MAX_RENDERBUFFER_SIZE);
                const d=Math.min(window.devicePixelRatio||1,3,max/x,max/y,Math.sqrt(6500000/(x*y)));
                canvas.width=Math.max(1,Math.round(x*d));canvas.height=Math.max(1,Math.round(y*d));
                gl.viewport(0,0,canvas.width,canvas.height);gl.uniform2f(uSize,x,y);
            },
            begin(){n=0;gl.clear(gl.COLOR_BUFFER_BIT);},
            draw(img,x,y,w,h,a,flip=false){
                if(!img||a<=0||n+30>data.length||x+w<0||y+h<0||x>ww||y>hh)return;
                const v=slot(img);if(!v)return;
                const [l,t,r,b]=v,u0=flip?r:l,u1=flip?l:r;
                point(x,y,u0,t,a);point(x+w,y,u1,t,a);point(x,y+h,u0,b,a);
                point(x,y+h,u0,b,a);point(x+w,y,u1,t,a);point(x+w,y+h,u1,b,a);
            },
            streak(img,x,y,len,thick,dx,dy,a){
                if(a<=0||n+30>data.length||x+len<0||x-len>ww||y+len<0||y-len>hh)return;
                const v=slot(img);if(!v)return;
                const [l,t,r,b]=v,half=thick*.5;
                const hx=x+dx*half,hy=y+dy*half,tx=hx-dx*len,ty=hy-dy*len;
                const nx=-dy*half,ny=dx*half;
                point(tx-nx,ty-ny,l,t,a);point(hx-nx,hy-ny,r,t,a);point(tx+nx,ty+ny,l,b,a);
                point(tx+nx,ty+ny,l,b,a);point(hx-nx,hy-ny,r,t,a);point(hx+nx,hy+ny,r,b,a);
            },
            end(){if(n){gl.bufferSubData(gl.ARRAY_BUFFER,0,data.subarray(0,n));gl.drawArrays(gl.TRIANGLES,0,n/5);}},
            fallback
        };
    }catch(e){return fallback();}
}

// V12 - Pháo hoa nét sáng, WebGL high-DPI và Canvas 2D dự phòng.
// Không cần framework/CDN. Các hình trang trí được tái sử dụng từ HTML.
const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
let renderer=createSkyRenderer(document.getElementById("fireworks"));
let canvas=renderer.canvas;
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
let drawCount=0, renderFPS=0, resizeTimer, slowWindows=0,gpuBad=0;
// Bảng màu ngọc và kim loại, ưu tiên sắc vàng hợp tổng thể.
const colors=["#FFD36A","#FFC04F","#F98B9D","#79D7E8","#9BDFC3","#C9ABFF","#FFE9AF"];
const gold="#FFD36A";
const streakMap=new Map();
const flashes=[];
function streakSprite(color){
    if(streakMap.has(color))return streakMap.get(color);
    const c=document.createElement("canvas");c.width=128;c.height=32;
    const g=c.getContext("2d");
    // Tia sáng có đuôi thuôn nhọn, lõi sáng rõ, quầng chỉ ở sát đầu.
    const halo=g.createRadialGradient(112,16,1,112,16,15);
    halo.addColorStop(0,color+"b0");halo.addColorStop(.4,color+"48");halo.addColorStop(1,color+"00");
    g.fillStyle=halo;g.fillRect(97,0,31,32);
    const glow=g.createLinearGradient(0,0,116,0);
    glow.addColorStop(0,color+"00");glow.addColorStop(.35,color+"40");glow.addColorStop(.9,color+"ad");glow.addColorStop(1,color+"bb");
    g.fillStyle=glow;g.beginPath();g.moveTo(0,16);g.lineTo(110,9);g.quadraticCurveTo(126,16,110,23);g.closePath();g.fill();
    const core=g.createLinearGradient(0,0,116,0);
    core.addColorStop(0,color+"00");core.addColorStop(.24,color+"80");core.addColorStop(.65,color);core.addColorStop(1,"#fffbed");
    g.fillStyle=core;g.beginPath();g.moveTo(0,16);g.lineTo(111,13);g.quadraticCurveTo(123,16,111,19);g.closePath();g.fill();
    // Các hạt lửa nhỏ nằm sẵn trong texture, không cần thêm particle.
    for(const [x,y,r,a] of [[18,16,1.8,.30],[33,14,2,.45],[51,18,2.4,.65],[71,16,2.5,.82],[91,15,2.9,.95]]){
        g.globalAlpha=a;g.fillStyle=color;g.beginPath();g.ellipse(x,y,r*1.35,r,0,0,Math.PI*2);g.fill();
    }
    g.globalAlpha=1;g.fillStyle="#fffdf5";g.beginPath();g.ellipse(113,16,4.5,4,0,0,Math.PI*2);g.fill();
    streakMap.set(color,c);return c;
}
const spriteMap=new Map();
const random=(a,b)=>a+Math.random()*(b-a);
function sprite(color) {
    if(!spriteMap.has(color)){
        const c=document.createElement("canvas");c.width=c.height=48;
        const g=c.getContext("2d"), grad=g.createRadialGradient(24,24,0,24,24,24);
        grad.addColorStop(0,"#fff9e2");grad.addColorStop(.27,color);
        grad.addColorStop(.6,color+"88");grad.addColorStop(1,color+"00");
        g.fillStyle=grad;g.fillRect(0,0,48,48);spriteMap.set(color,c);
    }
    return spriteMap.get(color);
}
const petalSprites=Array.from({length:16},(_,i)=>{
    const c=document.createElement("canvas");c.width=c.height=96;
    const g=c.getContext("2d");
    g.scale(2,2);g.translate(24,24);g.rotate(i*Math.PI/8);g.scale(.42+.58*Math.abs(Math.cos(i*Math.PI/8)),1);
    const gr=g.createLinearGradient(-10,-14,10,16);
    gr.addColorStop(0,"#ffe0dd");gr.addColorStop(.45,"#ffa2b9");gr.addColorStop(1,"#d34678");
    g.fillStyle=gr;g.beginPath();g.moveTo(0,-10);
    g.bezierCurveTo(-19,-24,-22,6,-2,18);g.bezierCurveTo(17,6,17,-23,0,-10);g.fill();
    return c;
});
function loadClouds(){
    const symbol=document.getElementById("asianCloud");
    if(!symbol)return;
    const mask=document.createElement("canvas");mask.width=400;mask.height=160;
    const g=mask.getContext("2d");
    if(typeof Path2D!=="undefined"){
        g.fill(new Path2D(symbol.querySelector("path").getAttribute("d")));
        cloudMask=g.getImageData(0,0,400,160).data;
    }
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
    const base=document.createElement("canvas");const d=Math.min(3,window.devicePixelRatio||1);base.width=Math.round(width*d);base.height=Math.round(height*d);
    const g=base.getContext("2d");g.scale(d,d);g.fillStyle="white";
    for(const s of stars){
        g.globalAlpha=s.a;g.beginPath();g.arc(s.x,s.y,s.r*.7,0,Math.PI*2);g.fill();
    }
    const sky=document.getElementById("stars");sky.replaceChildren(base);
    base.style.cssText="display:block;width:100%;height:100%;";
    // petals=Array.from({length:mobile?6:12},(_,i)=>({
    //     offset:i/(mobile?10:18),duration:random(10,15),phase:Math.random(),
    //     x:random(0,1.6),size:random(18,30),drift:random(1.1,1.6)
    // }));

    petals = Array.from({length:mobile?10:18},(_,i)=>({
    offset:i/(mobile?10:18),
    duration:random(10,15),
    phase:Math.random(),
    x:random(0,1.6),
    size:random(18,30),
    drift:random(1.1,1.6)
}));
    resizeBuffer();
    drawScene();
}
function resizeBuffer(){renderer.resize(width,height);}
function createExplosion(x,y,color=colors[Math.floor(Math.random()*colors.length)],heart=false,shape){
    if(!running||reduced)return;
    const kind=heart?"heart":shape||["chrysanthemum","ring","willow"][Math.floor(Math.random()*3)];
    const scale=Math.min(1.2,Math.max(.72,width/440));
    const n=Math.max(28,Math.round((heart?68:mobile?74:105)*quality));
    const angleOffset=random(0,Math.PI*2);
    const im=streakSprite(color), inner=streakSprite(gold);
    for(let i=0;i<n;i++){
        // Góc phân bố đều có chút sai lệch, tránh chùm tia vón lại.
        const a=i/n*Math.PI*2+angleOffset+random(-.035,.035);
        const layer=i%4===0;
        let speed=kind==="ring"?random(158,188):kind==="willow"?random(92,176):random(106,230);
        if(layer) speed*=kind==="ring"?.49:random(.38,.73);
        let vx=Math.cos(a)*speed*scale,vy=Math.sin(a)*speed*scale;
        if(heart){const t=i/n*Math.PI*2;vx=16*Math.sin(t)**3*10*scale;vy=-(13*Math.cos(t)-5*Math.cos(2*t)-2*Math.cos(3*t)-Math.cos(4*t))*10*scale;}
        const life=kind==="willow"?random(1.55,2.1):random(1.18,1.75);
        particles.push({x,y,vx,vy,life,age:0,size:random(5.2,7.1),trail:kind==="willow"?random(.20,.32):kind==="ring"?random(.11,.19):random(.15,.29),im:layer&&!heart?inner:im,phase:random(0,Math.PI*2),kind});
    }
    flashes.push({x,y,age:0,im:sprite(color)});
    if(flashes.length>8)flashes.shift();
    const limit=Math.floor((mobile?270:440)*quality);
    if(particles.length>limit)particles.splice(0,particles.length-limit);
}
function launchRandomRocket(){
    if(!running||rockets.length>=(mobile?4:6))return;
    const side=Math.random()<.5;
    const x=width*(side?random(.20,.28):random(.72,.80)),y=random(height*.17,height*.43);
    const color=Math.random()<.4?gold:colors[Math.floor(Math.random()*colors.length)];
    rockets.push({x,y:height,target:y,speed:random(480,610),color,im:streakSprite(color)});
}
function update(dt){
    elapsedScene+=dt;
    if (elapsedScene > nextRocket) {

    // Số quả pháo bắn đồng thời
    const count = mobile ? 3 : 4;

    for (let i = 0; i < count; i++) {
        launchRandomRocket();
    }

    // Khoảng cách giữa các lượt bắn
    nextRocket = elapsedScene +
        random(mobile ? 1.45 : 1.05,
               mobile ? 2.05 : 1.65) / quality;
}
    if(elapsedScene>nextMeteor){meteor={x:random(-width*.1,width*.55),y:random(0,height*.28),age:0};nextMeteor=elapsedScene+random(4,7);}
    if(meteor){meteor.age+=dt;meteor.x+=dt*230;meteor.y+=dt*105;if(meteor.age>1.5)meteor=null;}
    for(let i=rockets.length-1;i>=0;i--){
        const r=rockets[i];r.y-=r.speed*dt;
        if(r.y<=r.target){createExplosion(r.x,r.target,r.color);rockets[i]=rockets[rockets.length-1];rockets.pop();}
    }
    for(let i=flashes.length-1;i>=0;i--){flashes[i].age+=dt;if(flashes[i].age>.24)flashes.splice(i,1);}
    const drag=Math.exp(-.8*dt);
    for(let i=particles.length-1;i>=0;i--){
        const p=particles[i];p.age+=dt;
        if(p.age>=p.life){particles[i]=particles[particles.length-1];particles.pop();continue;}
        p.x+=p.vx*dt;p.y+=p.vy*dt;p.vx*=drag;p.vy=p.vy*drag+(p.kind==="willow"?64:32)*dt;
    }
}
function moonLight(){
    if(!cloudMask||!moonRect)return;
    const rects=[...document.querySelectorAll(".sky-cloud")].map(el=>el.getBoundingClientRect());
    clouds.forEach((c,i)=>{const r=rects[i];if(r){c.sx=r.left;c.sy=r.top;c.w=r.width;c.h=r.height;}});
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
    renderer.begin();
    if(reduced){renderer.end();return;}
    const white=sprite("#FFFFFF");
    for(let i=0;i<Math.min(10,stars.length);i++){
        const s=stars[i];
        if(moonRect&&s.x>=moonRect.left&&s.x<=moonRect.right&&s.y>=moonRect.top&&s.y<=moonRect.bottom)continue;
        renderer.draw(white,s.x-2,s.y-2,4,4,.2+.5*(1+Math.sin(elapsedScene*1.7+i))/2);
    }
    if(meteor){
        const alpha=Math.sin(Math.min(1,meteor.age/1.5)*Math.PI)*.8;
        for(let i=0;i<7;i++)renderer.draw(white,meteor.x-i*5,meteor.y-i*2.3,4,4,alpha*(1-i/8));
    }
    for(const c of petals){
        const t=(elapsedScene/c.duration+c.phase)%1;
        const x=((c.x+1.6-c.drift*t)%1.7)*width-width*.15;
        const y=-30+t*(height+60),i=Math.floor((elapsedScene*3+c.offset*16)%16);
        renderer.draw(petalSprites[i],x-c.size/2,y-c.size/2,c.size,c.size,.78*Math.min(1,t*10,(1-t)*8));
    }
    for(const f of flashes){
        const t=f.age/.24,diameter=14+t*28;
        renderer.draw(f.im,f.x-diameter/2,f.y-diameter/2,diameter,diameter,(1-t)**2*.86);
    }
    for(const r of rockets)renderer.streak(r.im,r.x,r.y,38,6,0,-1,.95);
    for(const p of particles){
        const t=p.age/p.life,speed=Math.hypot(p.vx,p.vy)||1;
        const fade=(1-t)**.85,twinkle=t>.6?.82+.18*Math.sin(p.age*32+p.phase):1;
        const alpha=fade*twinkle;
        const length=Math.max(p.size,Math.min(46,speed*p.trail,speed*p.age+4));
        renderer.streak(p.im,p.x,p.y,length,p.size,p.vx/speed,p.vy/speed,alpha);
    }
    renderer.end();
}
function targetFPS(){return renderer.kind==="WebGL"?(quality>.85?60:quality>.7?45:30):(quality>.85?30:24);}
function animate(now){
    if(!running)return;
    frameId=requestAnimationFrame(animate);
    if(!last){last=now;next=now;}
    if(now+1<next)return;
    const interval=1000/targetFPS();
    const dt=Math.min(.12,Math.max(0,(now-last)/1000));last=now;
    next+=interval;
    if(next<now-interval)next=now+interval;
    update(dt);drawScene();drawCount++;
    if(elapsedScene>nextMoon){moonLight();nextMoon=elapsedScene+.35;}
    if(!statsTime)statsTime=now;
    statsFrames++;
    if(now-statsTime>=2200){
        renderFPS=statsFrames*1000/(now-statsTime);
        const target=targetFPS();
        gpuBad=renderer.kind==="WebGL"&&renderFPS<23?gpuBad+1:0;
        if(gpuBad>=2){switchToCanvas();return;}
        slowWindows=renderFPS<target*.78?slowWindows+1:0;
        if(slowWindows>=1&&quality>.55){quality=Math.max(.55,quality-.15);slowWindows=0;root.classList.toggle("fx-lite",quality<.85);}
        statsFrames=0;statsTime=now;
    }
}
function syncAnimation(){
    const pause=reduced||document.hidden||giftModal.open;
    root.classList.toggle("fx-paused",pause);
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
function switchToCanvas(){
    if(renderer.kind!=="WebGL")return;
    running=false;cancelAnimationFrame(frameId);
    renderer=renderer.fallback();canvas=renderer.canvas;
    quality=1;gpuBad=0;slowWindows=0;root.classList.remove("fx-lite");
    resizeBuffer();syncAnimation();
}
function initScene(){
    prepareScene();loadClouds();syncAnimation();scheduleNewYear();
    canvas.addEventListener("webglcontextlost",event=>{
        event.preventDefault();switchToCanvas();
    },{once:true});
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
function getEffectStats(){return {renderFPS,drawCount,quality,particles:particles.length,buffer:[canvas.width,canvas.height],backend:renderer.kind,targetFPS:targetFPS(),running};}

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
