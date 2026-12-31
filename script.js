const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
// ========================================
// 1. TẠO BẦU TRỜI SAO
// ========================================

const starsContainer = document.getElementById("stars");

// Một lớp sao tĩnh được vẽ sẵn, chỉ một số sao nhấp nháy.
const starSeed = Array.from({length:innerWidth<600?58:110},()=>({
    x:Math.random(),y:Math.random(),size:Math.random()*2.5+1,
    opacity:.3+Math.random()*.6,delay:Math.random()*5
}));
const staticStars=document.createElement("canvas");
staticStars.style.cssText="position:absolute;inset:0;width:100%;height:100%;pointer-events:none";
starsContainer.append(staticStars);
function paintStars() {
    const w=innerWidth,h=innerHeight;
    staticStars.width=w;staticStars.height=h;
    const g=staticStars.getContext("2d");
    for(const s of starSeed.slice(12)) {
        const x=s.x*w,y=s.y*h,r=s.size*.65;
        g.globalAlpha=s.opacity;
        g.fillStyle="#fff";g.beginPath();g.arc(x,y,r,0,Math.PI*2);g.fill();
    }
}
paintStars();
let starResize;
window.addEventListener("resize",()=>{clearTimeout(starResize);starResize=setTimeout(paintStars,120);});
starSeed.slice(0,12).forEach(s=>{
    const star=document.createElement("div");
    star.className="star";star.style.width=star.style.height=s.size+"px";
    star.style.left=s.x*100+"%";star.style.top=s.y*100+"%";
    star.style.animationDelay=-s.delay+"s";
    star.style.animationDuration=(s.delay+2)+"s";
    starsContainer.append(star);
});

// ========================================
// 2. KHỞI TẠO CANVAS PHÁO HOA
// ========================================

const canvas = document.getElementById("fireworks");
const ctx = canvas.getContext("2d");
const mobile = matchMedia("(max-width: 600px)").matches || matchMedia("(pointer: coarse)").matches;
let particles = [], rockets = [];
let width = 1, height = 1, quality = 1;
let frameId = 0, lastFrame = 0, lastRocket = 0;
let sampleMs = 0, sampleFrames = 0, slowWindows = 0;
let running = false, hadEffects = false;

const colors = ["#FFD700","#FF4D6D","#00E5FF","#FF8C00","#C77DFF","#00FF99","#FFFFFF","#FF69B4"];
function randomColor() { return colors[Math.floor(Math.random() * colors.length)]; }

// Vẽ trước từng hạt nhỏ, tái sử dụng ảnh thay cho arc/save/restore mỗi frame.
const sprites = new Map();
function sprite(color) {
    if (!sprites.has(color)) {
        const c = document.createElement("canvas");
        c.width = c.height = 24;
        const g = c.getContext("2d");
        const glow = g.createRadialGradient(12,12,1,12,12,12);
        glow.addColorStop(0,color);
        glow.addColorStop(.38,color + "e0");
        glow.addColorStop(.62,color + "44");
        glow.addColorStop(1,color + "00");
        g.fillStyle = glow;
        g.fillRect(0,0,24,24);
        sprites.set(color,c);
    }
    return sprites.get(color);
}
function resizeCanvas() {
    width = window.innerWidth;
    height = window.innerHeight;
    const scale = Math.min(mobile ? .85 : 1, Math.sqrt(850000/(width*height))) * quality;
    canvas.width = Math.max(1,Math.round(width*scale));
    canvas.height = Math.max(1,Math.round(height*scale));
    ctx.setTransform(canvas.width/width,0,0,canvas.height/height,0,0);
}
resizeCanvas();
let resizeTimer;
window.addEventListener("resize", () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(resizeCanvas,120);
});
function capParticles() {
    const max = Math.floor((mobile ? 450 : 1000)*quality);
    if (particles.length > max) particles.splice(0,particles.length-max);
}
class Particle {
    constructor(x,y,color) {
        this.x=x;this.y=y;
        this.image=sprite(color);
        const angle=Math.random()*Math.PI*2, speed=Math.random()*6+1;
        this.vx=Math.cos(angle)*speed;this.vy=Math.sin(angle)*speed;
        this.alpha=1;this.gravity=.045;this.friction=.98;
        this.decay=Math.random()*.012+.008;this.size=Math.random()*2+1;
    }
    update(dt) {
        const drag=Math.pow(this.friction,dt);
        this.vx*=drag;this.vy=this.vy*drag+this.gravity*dt;
        this.x+=this.vx*dt;this.y+=this.vy*dt;
        this.alpha-=this.decay*dt;
    }
    draw() {
        const r=this.size*1.55,d=r*2;
        ctx.globalAlpha=Math.max(0,this.alpha);
        ctx.drawImage(this.image,this.x-r,this.y-r,d,d);
    }
}
class Rocket {
    constructor(x,y) {
        this.x=x+Math.random()*100-50;this.y=height;
        this.targetX=x;this.targetY=y;this.color=randomColor();
        this.speed=Math.random()*4+8;this.exploded=false;
        this.image=sprite(this.color);
    }
    update(dt) {
        this.y-=this.speed*dt;
        this.x+=(this.targetX-this.x)*(1-Math.pow(.94,dt));
        if(this.y<=this.targetY) {
            createExplosion(this.targetX,this.targetY,this.color);
            this.exploded=true;
        }
    }
    draw() {
        ctx.globalAlpha=.75;
        ctx.drawImage(this.image,this.x-3,this.y-5,6,32);
        ctx.globalAlpha=1;
        ctx.drawImage(this.image,this.x-3,this.y-4,6,8);
    }
}
function createExplosion(x,y,color=randomColor()) {
    if(reduced || document.hidden || document.querySelector("dialog[open]")) return;
    const amount=Math.round((mobile?48:90)*quality);
    for(let i=0;i<amount;i++) particles.push(new Particle(x,y,color));
    capParticles();
}
function launchRandomRocket() {
    if(reduced || document.hidden || document.querySelector("dialog[open]")) return;
    if(rockets.length>= (mobile?5:9)) return;
    rockets.push(new Rocket(Math.random()*width,Math.random()*height*.55+height*.08));
}
function animate(now) {
    if(!running) return;
    frameId=requestAnimationFrame(animate);
    if(!lastFrame) {lastFrame=now;return;}
    const elapsed=now-lastFrame;
    if(elapsed<12) return; // Giữ tối đa khoảng 60 fps trên màn hình 120Hz.
    lastFrame=now;
    const dt=Math.min(3,elapsed/(1000/60));
    // Chỉ hạ độ phân giải và số hạt nếu frame thực tế chậm liên tục.
    sampleMs+=elapsed; sampleFrames++;
    if(sampleMs>=2400) {
        const fps=sampleFrames*1000/sampleMs;
        if(fps<42) slowWindows++; else slowWindows=0;
        if((slowWindows>=2 || fps<27) && quality>.58) {
            quality=Math.max(.58,quality-.14);
            document.documentElement.classList.toggle("fx-lite",quality<.85);
            resizeCanvas();capParticles();slowWindows=0;
        }
        sampleMs=0;sampleFrames=0;
    }
    if(now-lastRocket>(mobile?1350:1000)/quality) {launchRandomRocket();lastRocket=now;}
    // Không repaint nếu canvas đã trống.
    const hasEffects=particles.length>0 || rockets.length>0;
    if(!hasEffects && !hadEffects) return;
    hadEffects=hasEffects;
    ctx.globalAlpha=1;
    ctx.clearRect(0,0,width,height);
    for(let i=rockets.length-1;i>=0;i--) {
        const r=rockets[i];r.update(dt);
        if(r.exploded) {rockets[i]=rockets[rockets.length-1];rockets.pop();}
        else r.draw();
    }
    ctx.globalCompositeOperation="lighter";
    for(let i=particles.length-1;i>=0;i--) {
        const p=particles[i];p.update(dt);
        if(p.alpha<=0) {particles[i]=particles[particles.length-1];particles.pop();}
        else {
            // Vệt sáng ngắn, không cần destination-out toàn canvas.
            if(quality>.7) {
                ctx.globalAlpha=p.alpha*.24;
                const r=p.size*1.2;
                ctx.drawImage(p.image,p.x-p.vx*2-r,p.y-p.vy*2-r,r*2,r*2);
            }
            p.draw();
        }
    }
    ctx.globalAlpha=1;ctx.globalCompositeOperation="source-over";
}
function syncAnimation() {
    const pause = reduced || document.hidden || !!document.querySelector("dialog[open]");
    document.documentElement.classList.toggle("fx-paused",pause);
    if(pause) {
        running=false;cancelAnimationFrame(frameId);
        particles.length=0;rockets.length=0;
        ctx.clearRect(0,0,width,height);
    } else if(!running) {
        running=true;lastFrame=0;sampleMs=0;sampleFrames=0;slowWindows=0;
        lastRocket=performance.now();
        frameId=requestAnimationFrame(animate);
    }
}
document.addEventListener("visibilitychange",syncAnimation);
syncAnimation();

// ========================================
// 8. CLICK CHUỘT ĐỂ BẮN PHÁO HOA
// ========================================

let clickTimer;

document.addEventListener("click", (event) => {

    if (event.target.closest("button, dialog")) {
        return;
    }

    clearTimeout(clickTimer);

    if (event.detail > 1) {
        return;
    }

    clickTimer = setTimeout(() => {

        createExplosion(
            event.clientX,
            event.clientY
        );

    }, 300);
});


// ========================================
// 9. BẮN PHÁO HOA HÀNG LOẠT
// ========================================

function fireworksShow() {

    for (let i = 0; i < 8; i++) {

        setTimeout(() => {

            launchRandomRocket();

        }, i * 150);
    }
}

// ========================================
// 10. ĐẾM NGƯỢC NĂM MỚI
// ========================================

const newYear = new Date(
    "2027-01-01T00:00:00+07:00"
).getTime();

// Đồng hồ đã ẩn; chỉ cần tự bắn pháo hoa lúc giao năm.
let celebrated = false;
function checkNewYear() {
    if (celebrated || document.hidden) return;
    const remaining = newYear - Date.now();
    if (remaining <= 0) {
        celebrated = true;
        fireworksShow();
    } else {
        setTimeout(checkNewYear,Math.min(remaining,2147483647));
    }
}
checkNewYear();
document.addEventListener("visibilitychange",checkNewYear);

// Lời chúc cố định nằm trong index.html
const letter = document.getElementById("wishText");
const hint = document.querySelector(".ornament");
function updateHint() {
    hint.textContent = letter.scrollHeight - letter.scrollTop - letter.clientHeight > 2
        ? "Cuộn để đọc tiếp ↓" : "✧";
}
letter.addEventListener("scroll", updateHint);
new ResizeObserver(updateHint).observe(letter);

// 12. MỞ VÀ ĐÓNG THIỆP
// ========================================

const giftModal = document.getElementById("giftModal");
document.getElementById("openGift").addEventListener("click", () => {
    giftModal.showModal();
    syncAnimation();
    letter.scrollTop = 0;
    updateHint();
    if (reduced) return;

    // Vệt sáng bung ra theo nhịp linh vật ngẩng đầu
    const crest = giftModal.querySelector(".crest");
    for (let i = 0; i < 32; i++) {
        const ray = document.createElement("i");
        ray.style.setProperty("--angle", (i * 11.25) + "deg");
        ray.style.animationDelay = (0.65 + Math.random() * 0.24) + "s";
        crest.append(ray);
        ray.onanimationend = () => ray.remove();
    }
});
document.getElementById("closeGift").onclick = () => giftModal.close();
giftModal.addEventListener("click", event => {
    if (event.target !== giftModal) return;
    const r = giftModal.getBoundingClientRect();
    if (event.clientX < r.left || event.clientX > r.right ||
        event.clientY < r.top || event.clientY > r.bottom) giftModal.close();
});
giftModal.onclose = () => { giftModal.querySelectorAll("i").forEach(ray => ray.remove()); syncAnimation(); };

// Cánh đào rơi chéo từ phía trên bên phải, phân bố đều ngay khi mở trang.
if (!reduced) {
    const petals = document.querySelector(".petals");
    const count = innerWidth < 600 ? 6 : 12;
    for (let i = 0; i < count; i++) {
        const petal = document.createElement("i");
        const duration = 10 + Math.random() * 5;
        petal.style.left = (i + Math.random()) * 154 / count + "%";
        petal.style.setProperty("--size", 14 + Math.random() * 9 + "px");
        // petal.style.setProperty("--drift", -(42 + Math.random() * 20) + "vw");
        petal.style.setProperty("--drift", -(110 + Math.random() * 50) + "vw");
        petal.style.animationDuration = duration + "s";
        petal.style.animationDelay = -Math.random() * duration + "s";
        petals.append(petal);
    }
}
window.addEventListener("load", () => {

    for (let i = 0; i < 5; i++) {

        setTimeout(launchRandomRocket, i * 300);
    }
});


document.addEventListener("keydown", (event) => {

    if (
        event.code === "Space" &&
        !event.repeat &&
        !giftModal.open &&
        !event.target.closest("button")
    ) {

        event.preventDefault();

        fireworksShow();
    }
});

function createShootingStar() {

    const star = document.createElement("div");

    star.className = "shooting-star";

    star.style.left = Math.random() * 65 - 15 + "vw";
    star.style.top = Math.random() * 35 + "vh";

    star.style.animationDuration =
        Math.random() * 1.5 + 1.2 + "s";

    document.body.appendChild(star);

    setTimeout(() => {
        star.remove();
    }, 3000);
}

setInterval(() => {

    if (!reduced && running) {
        createShootingStar();
    }

}, 3500);

// ========================================
// 17. BỤI SAO THEO CHUỘT
// ========================================

let lastDustTime = 0;

document.addEventListener("mousemove", (event) => {

    const now = Date.now();

    if (reduced || mobile || !running || quality < .85 || now - lastDustTime < 75) {
        return;
    }

    lastDustTime = now;

    const dust = document.createElement("span");

    dust.className = "magic-dust";

    dust.textContent = Math.random() > 0.5 ? "✦" : "✧";

    dust.style.left = event.clientX + "px";
    dust.style.top = event.clientY + "px";

    dust.style.fontSize =
        Math.random() * 14 + 8 + "px";

    dust.style.setProperty(
        "--dx",
        Math.random() * 60 - 30 + "px"
    );

    dust.style.setProperty(
        "--dy",
        Math.random() * 50 + 10 + "px"
    );

    document.body.appendChild(dust);

    setTimeout(() => {
        dust.remove();
    }, 900);
});

// ========================================
// 18. PHÁO HOA TRÁI TIM
// ========================================

function createHeartFirework(x, y) {

    if (reduced || !running) return;
    const heartColors = [
        "#ff1744",
        "#ff4081",
        "#ff80ab",
        "#ff5252",
        "#ff99cc"
    ];

    const scale = window.innerWidth < 600
        ? 0.16
        : 0.28;

    for (let i = 0; i < 80; i++) {

        const angle = (i / 80) * Math.PI * 2;

        const heartX =
            16 * Math.pow(Math.sin(angle), 3);

        const heartY =
            13 * Math.cos(angle)
            - 5 * Math.cos(2 * angle)
            - 2 * Math.cos(3 * angle)
            - Math.cos(4 * angle);

        const particle = new Particle(
            x,
            y,
            heartColors[
                Math.floor(Math.random() * heartColors.length)
            ]
        );

        particle.vx = heartX * scale;
        particle.vy = -heartY * scale;

        particle.gravity = 0.012;
        particle.friction = 0.985;
        particle.decay = 0.008;
        particle.size = 2.5;

        particles.push(particle);
    }
    capParticles();
}

document.addEventListener("dblclick", (event) => {

    if (event.target.closest("button, dialog")) {
        return;
    }

    createHeartFirework(
        event.clientX,
        event.clientY
    );
});

// ========================================
// TẠO ĐÈN LỒNG
// ========================================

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

// Ánh trăng: raster hóa hình mây một lần, tra cứu vùng che theo lưới nhỏ.
(() => {
    const moon = document.querySelector(".moon");
    const clouds = [...document.querySelectorAll(".sky-cloud")];
    const shape = document.querySelector("#asianCloud path");
    if(!moon || !shape || !clouds.length) return;
    const map = document.createElement("canvas");
    map.width=400;map.height=160;
    const g=map.getContext("2d");
    g.fill(new Path2D(shape.getAttribute("d")));
    const pixels=g.getImageData(0,0,400,160).data;
    const points=[];
    for(let x=0;x<8;x++) for(let y=0;y<8;y++) {
        const px=(x+.5)/8,py=(y+.5)/8;
        if((px-.5)**2+(py-.5)**2<=.25) points.push([px,py]);
    }
    const info=clouds.map(el=>({
        el, density:parseFloat(getComputedStyle(el).opacity)||.4,
        flipped:el.matches(".cloud-right,.cloud-small-right,.cloud-extra-right"),
        last:-1
    }));
    const coverage=new Float32Array(points.length);
    let lastDim=-1;
    function updateMoonLight() {
        if(!running) return;
        const m=moon.getBoundingClientRect(), cx=m.left+m.width/2,cy=m.top+m.height/2;
        // Đọc tất cả vị trí trước khi thay đổi bất kỳ style nào.
        const rects=info.map(c=>c.el.getBoundingClientRect());
        coverage.fill(0);
        info.forEach((c,i)=>{
            const r=rects[i]; if(!r.width||!r.height) return;
            const dx=Math.max(r.left-cx,0,cx-r.right),dy=Math.max(r.top-cy,0,cy-r.bottom);
            const distance=Math.hypot(dx,dy);
            const proximity=Math.max(0,1-distance/(m.width*1.5));
            const glow=Math.round(proximity*10)/10;
            if(c.last!==glow) {
                c.last=glow;
                c.el.style.opacity=String(Math.min(1,c.density*(1+glow*.32)));
            }
            if(distance>m.width/2) return;
            points.forEach(([px,py],k)=>{
                let x=(m.left+px*m.width-r.left)/r.width*400;
                const y=(m.top+py*m.height-r.top)/r.height*160;
                if(c.flipped)x=400-x;
                const ix=Math.floor(x),iy=Math.floor(y);
                if(ix<0||ix>=400||iy<0||iy>=160) return;
                const mask=pixels[(iy*400+ix)*4+3]/255;
                const density=Math.min(1,c.density*1.4)*mask;
                coverage[k]=1-(1-coverage[k])*(1-density);
            });
        });
        const dim=Math.round(coverage.reduce((a,b)=>a+b,0)/points.length*24)/24;
        if(dim!==lastDim) {
            lastDim=dim;
            moon.style.opacity=String(1-dim*.54);
        }
    }
    setInterval(updateMoonLight,300);
    updateMoonLight();
    let timer;
    window.addEventListener("resize",()=>{
        clearTimeout(timer);
        timer=setTimeout(()=>{
            info.forEach(c=>{c.el.style.opacity="";c.density=parseFloat(getComputedStyle(c.el).opacity)||.4;c.last=-1;});
            updateMoonLight();
        },180);
    });
})();
