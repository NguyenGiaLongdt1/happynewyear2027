const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
// ========================================
// 1. TẠO BẦU TRỜI SAO
// ========================================

const starsContainer = document.getElementById("stars");

for (let i = 0; i < (innerWidth < 600 ? 75 : 160); i++) {

    const star = document.createElement("div");

    star.classList.add("star");

    const size = Math.random() * 2.5 + 1;

    star.style.width = size + "px";
    star.style.height = size + "px";

    star.style.left = Math.random() * 100 + "%";
    star.style.top = Math.random() * 100 + "%";

    star.style.animationDelay = Math.random() * 5 + "s";
    star.style.animationDuration = Math.random() * 3 + 2 + "s";

    starsContainer.appendChild(star);
}


// ========================================
// 2. KHỞI TẠO CANVAS PHÁO HOA
// ========================================

const canvas = document.getElementById("fireworks");
const ctx = canvas.getContext("2d");

let particles = [];
let rockets = [];

function resizeCanvas() {

    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
}

resizeCanvas();

window.addEventListener("resize", resizeCanvas);

const colors = [
    "#FFD700",
    "#FF4D6D",
    "#00E5FF",
    "#FF8C00",
    "#C77DFF",
    "#00FF99",
    "#FFFFFF",
    "#FF69B4"
];

function randomColor() {
    return colors[Math.floor(Math.random() * colors.length)];
}


// ========================================
// 3. HẠT PHÁO HOA
// ========================================

class Particle {

    constructor(x, y, color) {

        this.x = x;
        this.y = y;

        this.color = color;

        const angle = Math.random() * Math.PI * 2;
        const speed = Math.random() * 6 + 1;

        this.vx = Math.cos(angle) * speed;
        this.vy = Math.sin(angle) * speed;

        this.alpha = 1;
        this.gravity = 0.045;
        this.friction = 0.98;

        this.decay = Math.random() * 0.012 + 0.008;

        this.size = Math.random() * 2 + 1;
    }

    update() {

        this.vx *= this.friction;
        this.vy *= this.friction;

        this.vy += this.gravity;

        this.x += this.vx;
        this.y += this.vy;

        this.alpha -= this.decay;
    }

    draw() {

        ctx.save();

        ctx.globalAlpha = Math.max(this.alpha, 0);

        ctx.beginPath();

        ctx.arc(
            this.x,
            this.y,
            this.size,
            0,
            Math.PI * 2
        );

        ctx.fillStyle = this.color;
        ctx.fill();

        ctx.restore();
    }
}


// ========================================
// 4. TÊN LỬA BAY LÊN
// ========================================

class Rocket {

    constructor(targetX, targetY) {

        this.x = targetX + Math.random() * 100 - 50;
        this.y = canvas.height;

        this.targetX = targetX;
        this.targetY = targetY;

        this.color = randomColor();

        this.speed = Math.random() * 4 + 8;

        this.exploded = false;
    }

    update() {

        this.y -= this.speed;

        this.x += (this.targetX - this.x) * 0.06;

        if (this.y <= this.targetY) {

            createExplosion(
                this.targetX,
                this.targetY,
                this.color
            );

            this.exploded = true;
        }
    }

    draw() {

        ctx.save();

        ctx.beginPath();

        ctx.moveTo(this.x, this.y);
        ctx.lineTo(this.x, this.y + 25);

        ctx.strokeStyle = this.color;
        ctx.lineWidth = 2;

        ctx.shadowBlur = 12;
        ctx.shadowColor = this.color;

        ctx.stroke();

        ctx.restore();
    }
}


// ========================================
// 5. TẠO VỤ NỔ PHÁO HOA
// ========================================

function createExplosion(x, y, color = randomColor()) {

    const amount = window.innerWidth < 600 ? 55 : 100;

    for (let i = 0; i < amount; i++) {

        particles.push(
            new Particle(x, y, color)
        );
    }

    // Giới hạn số hạt để tránh giật khi click liên tục
    if (particles.length > 2500) {
        particles.splice(0, particles.length - 2500);
    }
}


// ========================================
// 6. VÒNG LẶP ANIMATION
// ========================================

function animate() {
    if (reduced) return;

    // Làm mờ dần các vệt pháo hoa cũ
    ctx.globalCompositeOperation = "destination-out";

    ctx.fillStyle = "rgba(0, 0, 0, 0.2)";

    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.globalCompositeOperation = "lighter";

    rockets.forEach(rocket => {

        rocket.update();
        rocket.draw();
    });

    rockets = rockets.filter(rocket => !rocket.exploded);

    particles.forEach(particle => {

        particle.update();
        particle.draw();
    });

    particles = particles.filter(particle => particle.alpha > 0);

    requestAnimationFrame(animate);
}

animate();


// ========================================
// 7. TỰ ĐỘNG BẮN PHÁO HOA
// ========================================

function launchRandomRocket() {
    if (reduced || document.hidden) return;

    const x = Math.random() * canvas.width;

    const y = Math.random() * canvas.height * 0.55
              + canvas.height * 0.08;

    rockets.push(new Rocket(x, y));
}

setInterval(() => {

    if (!document.hidden && !document.querySelector("dialog[open]")) {
        launchRandomRocket();
    }

}, 1000);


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

let celebrated = false;

function updateCountdown() {

    const now = Date.now();

    const distance = newYear - now;

    if (distance <= 0) {

        if (!celebrated) {

            celebrated = true;

            document.getElementById("countdown").innerHTML = `
                <h2 style="color: #ffdb83;">
                    ✦ Chúc mừng năm mới ✦
                </h2>
            `;

            fireworksShow();
            
        }

        return;
    }

    const days = Math.floor(
        distance / (1000 * 60 * 60 * 24)
    );

    const hours = Math.floor(
        (distance / (1000 * 60 * 60)) % 24
    );

const minutes = Math.floor(
    distance / (1000 * 60)
);

    const seconds = Math.floor(
        (distance / 1000) % 60
    );

    document.getElementById("days").textContent =
        String(days).padStart(2, "0");

    document.getElementById("hours").textContent =
        String(hours).padStart(2, "0");

    document.getElementById("minutes").textContent =
        String(minutes).padStart(2, "0");

    document.getElementById("seconds").textContent =
        String(seconds).padStart(2, "0");
}

updateCountdown();

setInterval(updateCountdown, 1000);


// ========================================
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
giftModal.onclose = () => giftModal.querySelectorAll("i").forEach(ray => ray.remove());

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

    if (!document.hidden && !document.querySelector("dialog[open]")) {
        createShootingStar();
    }

}, 3500);

// ========================================
// 17. BỤI SAO THEO CHUỘT
// ========================================

let lastDustTime = 0;

document.addEventListener("mousemove", (event) => {

    const now = Date.now();

    if (now - lastDustTime < 35) {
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

        const angle = (i / 180) * Math.PI * 2;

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

    // ========================================
// HIỆU ỨNG MÂY CHE MẶT TRĂNG
// ========================================

(() => {

    const moon = document.querySelector(".moon");

    const clouds = document.querySelectorAll(".sky-cloud");

    if (!moon || clouds.length === 0) {
        return;
    }

    // Lấy đường viền thân mây bên trong SVG
    const cloudShape = document.querySelector(
        "#asianCloud path"
    );

    if (!cloudShape) {
        return;
    }

    // Tạo hình dạng mây để kiểm tra điểm giao
    const cloudPath = new Path2D(
        cloudShape.getAttribute("d")
    );

    const checkCanvas = document.createElement("canvas");

    const checkContext = checkCanvas.getContext("2d");

    // ========================================
    // TẠO CÁC ĐIỂM KIỂM TRA TRÊN MẶT TRĂNG
    // ========================================

    const samplePoints = [];

    const resolution = 16;

    for (let x = 0; x < resolution; x++) {

        for (let y = 0; y < resolution; y++) {

            const px = (x + 0.5) / resolution;
            const py = (y + 0.5) / resolution;

            const dx = px - 0.5;
            const dy = py - 0.5;

            // Chỉ lấy những điểm nằm trong hình tròn

            if (dx * dx + dy * dy <= 0.25) {

                samplePoints.push({
                    x: px,
                    y: py
                });
            }
        }
    }

    // ========================================
    // CẬP NHẬT ÁNH SÁNG MẶT TRĂNG
    // ========================================

    function updateMoonLight() {

        if (document.hidden) {
            return;
        }

        const moonRect = moon.getBoundingClientRect();

        const moonCenterX =
            moonRect.left + moonRect.width / 2;

        const moonCenterY =
            moonRect.top + moonRect.height / 2;

        const coveredPoints =
            new Array(samplePoints.length).fill(0);

        clouds.forEach(cloud => {

            const cloudRect = cloud.getBoundingClientRect();

            if (!cloudRect.width || !cloudRect.height) {
                return;
            }

            const cloudStyle = getComputedStyle(cloud);

            const cloudOpacity =
                parseFloat(cloudStyle.opacity) || 0;

            // Xác định mây có bị lật ngang không

            const isFlipped =
                cloud.classList.contains("cloud-right") ||
                cloud.classList.contains("cloud-small-right") ||
                cloud.classList.contains("cloud-extra-right");

            // Khoảng cách từ tâm trăng đến khung mây

            const distanceX = Math.max(
                cloudRect.left - moonCenterX,
                0,
                moonCenterX - cloudRect.right
            );

            const distanceY = Math.max(
                cloudRect.top - moonCenterY,
                0,
                moonCenterY - cloudRect.bottom
            );

            const distance = Math.hypot(
                distanceX,
                distanceY
            );

            // ========================================
            // ÁNH TRĂNG CHIẾU LÊN VIỀN MÂY
            // ========================================

            const lightRange = moonRect.width * 1.5;

            const proximity = Math.max(
                0,
                1 - distance / lightRange
            );

            const cloudBrightness =
                1 + proximity * 0.4;

            const cloudGlow =
                0.2 + proximity * 0.4;

            cloud.style.setProperty(
                "--cloud-brightness",
                cloudBrightness.toFixed(2)
            );

            cloud.style.setProperty(
                "--cloud-glow",
                cloudGlow.toFixed(2)
            );

            // Nếu mây ở xa thì bỏ qua

            if (distance > moonRect.width / 2) {
                return;
            }

            // ========================================
            // TÍNH DIỆN TÍCH MÂY CHE MẶT TRĂNG
            // ========================================

            samplePoints.forEach((point, index) => {

                const screenX =
                    moonRect.left + point.x * moonRect.width;

                const screenY =
                    moonRect.top + point.y * moonRect.height;

                // Quy đổi tọa độ màn hình sang SVG
                // viewBox của mây là 0 0 400 160

                let svgX =
                    (screenX - cloudRect.left)
                    / cloudRect.width * 400;

                const svgY =
                    (screenY - cloudRect.top)
                    / cloudRect.height * 160;

                if (isFlipped) {
                    svgX = 400 - svgX;
                }

                // Kiểm tra điểm có nằm trong thân mây

                if (
                    checkContext.isPointInPath(
                        cloudPath,
                        svgX,
                        svgY
                    )
                ) {

                    const density = Math.min(
                        1,
                        cloudOpacity * 1.4
                    );

                    // Cộng dồn khi nhiều lớp mây che nhau

                    coveredPoints[index] =
                        1 - (1 - coveredPoints[index])
                        * (1 - density);
                }
            });
        });

        // ========================================
        // TỶ LỆ CHE PHỦ TỪ 0 ĐẾN 1
        // ========================================

        const coverage = coveredPoints.reduce(
            (sum, value) => sum + value,
            0
        ) / samplePoints.length;

        // ========================================
        // ĐIỀU CHỈNH ĐỘ SÁNG MẶT TRĂNG
        // ========================================

        const brightness = 1.15 - coverage * 0.60;

        const blur = coverage * 1.8;

        const glow = 0.75 - coverage * 0.55;

        const halo = 0.35 - coverage * 0.27;

        moon.style.setProperty(
            "--moon-brightness",
            brightness.toFixed(3)
        );

        moon.style.setProperty(
            "--moon-blur",
            blur.toFixed(2) + "px"
        );

        moon.style.setProperty(
            "--moon-glow",
            glow.toFixed(3)
        );

        moon.style.setProperty(
            "--moon-halo",
            halo.toFixed(3)
        );
    }

    // Kiểm tra 10 lần mỗi giây

    setInterval(updateMoonLight, 100);

    updateMoonLight();

})();
