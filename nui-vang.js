// ========================================
// NÚI NON TRÙNG ĐIỆP VIỀN VÀNG
// ========================================

(() => {

    if (document.getElementById('nui-vang')) return;

    const landscape = document.createElement('div');

    landscape.id = 'nui-vang';

    landscape.setAttribute('aria-hidden', 'true');

    // ========================================
    // 1. HÌNH DÁNG 3 LỚP NÚI
    // ========================================

    const ridges = [

        // Núi phía xa
        'M0 102 L24 77 32 79 51 61 59 64 74 50 86 53 118 22 128 31 133 30 151 53 159 54 177 75 197 84 221 106 235 102 263 113 284 99 295 102 330 80 341 85 352 78 375 98 390 100 405 115 423 114 450 127 492 103 503 105 526 86 539 90 551 83 564 92 594 65 612 72 626 59 642 63 688 18 704 36 714 35 738 58 749 55 786 85 800 78',

        // Núi ở giữa
        'M0 32 L26 46 42 68 64 73 69 81 96 88 116 109 141 115 156 131 181 125 205 138 240 143 276 161 299 151 321 154 347 142 361 146 400 163 446 149 471 150 496 131 513 135 555 111 582 120 598 107 623 102 636 87 655 90 669 79 685 89 718 72 737 83 756 65 770 69 800 42',

        // Núi phía trước
        'M0 92 L32 105 57 121 81 116 115 133 142 139 168 154 198 161 222 176 267 183 300 200 360 206 409 199 433 190 475 188 496 177 536 171 564 159 590 163 619 149 666 144 697 130 716 136 750 112 765 115 800 92'
    ];

    // ========================================
    // 2. MÀU SẮC CÁC LỚP NÚI
    // ========================================

    const fills = [

        // Núi xa
        ['#50698b', '#14284b'],

        // Núi giữa
        ['#243d62', '#09172e'],

        // Núi gần
        ['#112540', '#030919']
    ];

    // ========================================
    // 3. ÁNH SÁNG TRÊN SƯỜN NÚI
    // ========================================

    const facets = [

        'M118 22L96 77 111 66 85 114 148 54 133 30 128 31Z M688 18L665 76 681 60 649 106 711 65 704 36Z M330 80L310 112 344 90Z M594 65L570 111 608 79Z',

        'M0 32L17 84 10 81 48 127 42 68 26 46Z M669 79L637 132 664 111 650 141 685 89Z M800 42L772 112 789 95 761 141 800 112Z M555 111L529 149 577 122Z',

        'M81 116L52 160 73 149 40 198 108 139Z M750 112L722 167 750 151 726 213 788 135Z'
    ];

    // ========================================
    // 4. TẠO TỪNG LỚP NÚI BẰNG SVG
    // ========================================

    const layer = i => `

        <linearGradient
            id="nv-fill${i}"
            x2="0"
            y2="1">

            <stop stop-color="${fills[i][0]}"/>

            <stop
                offset="1"
                stop-color="${fills[i][1]}"
            />

        </linearGradient>

        <!-- Thân núi -->

        <path
            d="${ridges[i]} V240 H0Z"
            fill="url(#nv-fill${i})"
        />

        <!-- Sườn núi -->

        <path
            d="${facets[i]}"
            fill="#f5d595"
            opacity=".11"
        />

        <!-- Viền vàng -->

        <path
            d="${ridges[i]}"
            fill="none"
            stroke="url(#nv-gold)"
            stroke-width="${1.8 + i * .35}"
            stroke-linejoin="round"
        />

        <!-- Ánh sáng chạy trên đỉnh núi -->

        <path
            d="${ridges[i]}"
            class="nv-shine"
            pathLength="100"
            fill="none"
            stroke="#fff6c8"
            stroke-width="2.5"
            style="animation-delay:-${i * 5}s"
        />

        <!-- Sương mù giữa các dãy núi -->

        ${i < 2 ? `

            <ellipse
                class="nv-mist"
                cx="${i ? 410 : 352}"
                cy="${i ? 182 : 142}"
                rx="325"
                ry="29"
                fill="url(#nv-fog)"
                style="animation-delay:-${i * 12}s"
            />

        ` : ''}

    `;

    // ========================================
    // 5. CSS VÀ HIỆU ỨNG CHUYỂN ĐỘNG
    // ========================================

    landscape.innerHTML = `

        <style>

            #nui-vang {

                position: fixed;

                inset: auto 0 0;

                height: var(--nv-height, 17svh);

                pointer-events: none;

                z-index: 1;

                overflow: hidden;
            }

            #nui-vang svg {

                width: 100%;
                height: 100%;

                display: block;
            }

            /* Sương mù */

            #nui-vang .nv-mist {

                animation:
                    nv-drift 17s ease-in-out infinite alternate;
            }

            /* Ánh sáng chạy trên đỉnh núi */

            #nui-vang .nv-shine {

                stroke-dasharray: 4 96;

                animation:
                    nv-flow 17s ease-in-out infinite;
            }

            /* Hạt bụi vàng */

            #nui-vang i {

                position: absolute;

                width: 2px;
                height: 2px;

                border-radius: 50%;

                background: #ffe49a;

                box-shadow:
                    0 0 5px 1px #ffc05499;

                animation:
                    nv-dust 6s ease-out infinite;

                opacity: 0;
            }

            /* Chuyển động ánh sáng */

            @keyframes nv-flow {

                to {
                    opacity: .15;
                }
            }

            /* Chuyển động sương mù */

            @keyframes nv-drift {

                from {
                    transform: translateX(-100px);
                }

                to {
                    transform: translateX(100px);
                }
            }

            /* Chuyển động bụi vàng */

            @keyframes nv-dust {

                0% {
                    opacity: 0;
                }

                40% {
                    opacity: .94;
                }

                100% {

                    opacity: 0;

                    transform:
                        translate(9px, -42px);
                }
            }

            /* Hỗ trợ thiết bị giảm chuyển động */

            @media (prefers-reduced-motion: reduce) {

                #nui-vang * {
                    animation: none !important;
                }

                #nui-vang .nv-shine {
                    display: none;
                }
            }

        </style>

        <!-- =================================
             VẼ PHONG CẢNH NÚI
        ================================== -->

        <svg
            viewBox="0 0 800 240"
            preserveAspectRatio="none">

            <defs>

                <!-- Gradient viền vàng -->

                <linearGradient id="nv-gold">

                    <stop
                        stop-color="#bd7c2d"
                    />

                    <stop
                        offset=".14"
                        stop-color="#ffde85"
                    />

                    <stop
                        offset=".5"
                        stop-color="#cc9140"
                        stop-opacity=".42"
                    />

                    <stop
                        offset=".86"
                        stop-color="#ffdb83"
                    />

                    <stop
                        offset="1"
                        stop-color="#bd7c2d"
                    />

                </linearGradient>

                <!-- Gradient sương mù -->

                <radialGradient id="nv-fog">

                    <stop
                        stop-color="#9eb8db"
                        stop-opacity=".39"
                    />

                    <stop
                        offset="1"
                        stop-color="#b2cdf1"
                        stop-opacity="0"
                    />

                </radialGradient>

            </defs>

            <!-- Render 3 lớp núi -->

            ${[0, 1, 2].map(layer).join('')}

            <!-- Đường cong vàng chân núi -->

            <path

                fill="none"

                stroke="#d79d4a"

                opacity=".5"

                stroke-width="1.3"

                d="
                    M0 136
                    Q91 220 260 224
                    T586 206
                    Q735 199 800 144

                    M0 150
                    Q80 226 200 230

                    M580 232
                    Q730 216 800 163
                "
            />

        </svg>

    `;

    // Thêm núi vào giao diện

    document.body.append(landscape);

    // ========================================
    // 6. TẠO HẠT BỤI VÀNG
    // ========================================

    for (let i = 0; i < (innerWidth < 600 ? 14 : 26); i++) {

        const dot = document.createElement('i');

        dot.style.left =
            Math.random() * 100 + '%';

        dot.style.bottom =
            Math.random() * 35 + '%';

        dot.style.animationDelay =
            -Math.random() * 6 + 's';

        landscape.append(dot);
    }

    // ========================================
    // 7. TỰ ĐỘNG CĂN CHỈNH CHIỀU CAO NÚI
    // ========================================

    const btn = document.getElementById('openGift');

    function fit() {

        const h = window.innerHeight;

        const gap = btn
            ? h - btn.getBoundingClientRect().bottom
            : h * .18;

        const height = Math.min(
            h * .18,
            225,
            Math.max(h * .07, gap - 4)
        );

        landscape.style.setProperty(
            '--nv-height',
            height + 'px'
        );
    }

    fit();

    window.addEventListener('resize', fit);

    window.addEventListener('load', fit);

    document.fonts.ready.then(fit);

    if (btn) {

        new ResizeObserver(fit)
            .observe(btn.closest('main') || btn);
    }

    document
        .querySelector('main')
        ?.addEventListener(
            'animationend',
            fit,
            { once: true }
        );

})();