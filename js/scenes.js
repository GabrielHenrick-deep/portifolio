/*
 * Cenas imersivas: revelação dos títulos, parallax do nome no Hero, Skills fixada
 * (passos por scroll) e Projetos em trilho horizontal.
 * Sem dependências: a coreografia do carro (GSAP) lê os mesmos marcadores de passo.
 */
(() => {
    const $ = (sel, root = document) => root.querySelector(sel);
    const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const isWide = () => window.innerWidth >= 960;
    const clamp = (v, a, b) => Math.min(Math.max(v, a), b);
    const pad2 = (n) => String(n).padStart(2, '0');

    /* ---------------- Títulos: revelação por máscara ---------------- */

    const titles = $$('[data-reveal]');
    if ('IntersectionObserver' in window) {
        const io = new IntersectionObserver((entries) => {
            entries.forEach((e) => {
                if (!e.isIntersecting) return;
                e.target.classList.add('is-in');
                io.unobserve(e.target);
            });
        }, { threshold: 0.3 });
        titles.forEach((t) => io.observe(t));
    } else {
        titles.forEach((t) => t.classList.add('is-in'));
    }

    /* ---------------- Hero: parallax do nome gigante ---------------- */

    const heroName = $('.hero-name');
    if (heroName && !reduced && window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
        window.addEventListener('pointermove', (e) => {
            const x = e.clientX / window.innerWidth - 0.5;
            const y = e.clientY / window.innerHeight - 0.5;
            heroName.style.setProperty('--mx', `${(-x * 28).toFixed(1)}px`);
            heroName.style.setProperty('--my', `${(-y * 16).toFixed(1)}px`);
        }, { passive: true });
    }

    /* ---------------- Sobre: tilt 3D da foto ---------------- */

    const driver = $('#driver-wrap');
    if (driver && !reduced && window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
        const card = $('.driver-card', driver);
        driver.addEventListener('pointermove', (e) => {
            const r = driver.getBoundingClientRect();
            const px = (e.clientX - r.left) / r.width;
            const py = (e.clientY - r.top) / r.height;
            driver.style.setProperty('--ry', `${((px - 0.5) * 14).toFixed(2)}deg`);
            driver.style.setProperty('--rx', `${((0.5 - py) * 12).toFixed(2)}deg`);
            if (card) {
                card.style.setProperty('--gx', `${(px * 100).toFixed(1)}%`);
                card.style.setProperty('--gy', `${(py * 100).toFixed(1)}%`);
                card.style.setProperty('--glare', '1');
            }
        });
        driver.addEventListener('pointerleave', () => {
            driver.style.setProperty('--ry', '0deg');
            driver.style.setProperty('--rx', '0deg');
            if (card) card.style.setProperty('--glare', '0');
        });
    }

    /* ---------------- Skills: cena fixada com passos ---------------- */

    const skillsTrack = $('#skills-track');
    const skillRows = $$('.skill-row');
    const skillMarkers = skillsTrack ? $$('[data-skill-step]', skillsTrack) : [];
    const skillsCur = $('#skills-cur');
    const skillIds = skillRows.map((r) => r.dataset.skill);
    let skillStep = -2;

    function updateSkills() {
        if (!skillsTrack) return;
        let idx = -1; // -1: mobile, todas as linhas abertas
        if (isWide()) {
            idx = 0;
            const mid = window.innerHeight * 0.5;
            skillMarkers.forEach((m, i) => {
                if (m.getBoundingClientRect().top <= mid) idx = i;
            });
        }
        if (idx === skillStep) return;
        skillStep = idx;
        skillRows.forEach((r, i) => r.classList.toggle('is-active', idx < 0 || i === idx));
        if (skillsCur) skillsCur.textContent = pad2(Math.max(idx, 0) + 1);
        window.dispatchEvent(new CustomEvent('skills:step', { detail: { id: skillIds[idx] || null, index: idx } }));
    }

    // Clicar numa categoria leva o scroll até o passo dela
    skillRows.forEach((row, i) => {
        row.addEventListener('click', () => {
            if (!isWide() || !skillMarkers[i]) return;
            const top = window.scrollY + skillMarkers[i].getBoundingClientRect().top - window.innerHeight * 0.28;
            window.scrollTo({ top, behavior: reduced ? 'auto' : 'smooth' });
        });
    });

    /* ---------------- Projetos: trilho horizontal ---------------- */

    const projTrack = $('#proj-track');
    const rail = $('#proj-rail');
    const cards = rail ? $$('.proj-card', rail) : [];
    const projBar = $('#proj-bar');
    const projCur = $('#proj-cur');
    let projDist = 0;
    let activeCard = -1;

    function layoutProjects() {
        if (!projTrack || !rail) return;
        if (!isWide()) {
            projTrack.style.removeProperty('--proj-h');
            rail.style.removeProperty('--x');
            return;
        }
        projDist = Math.max(rail.scrollWidth - window.innerWidth, 0);
        // altura = 1 tela fixa + distância horizontal (1:1 com o scroll) + folga para o último cartão
        projTrack.style.setProperty('--proj-h', `${Math.round(window.innerHeight + projDist + window.innerHeight * 0.25)}px`);
    }

    function updateProjects() {
        if (!projTrack || !rail || !isWide()) return;
        const total = projTrack.offsetHeight - window.innerHeight;
        const p = total > 0 ? clamp(-projTrack.getBoundingClientRect().top / total, 0, 1) : 0;
        const x = -p * projDist;
        rail.style.setProperty('--x', `${x.toFixed(1)}px`);
        if (projBar) projBar.style.setProperty('--p', p.toFixed(4));

        // Cartão ativo = o mais próximo do centro da tela
        const mid = window.innerWidth / 2;
        let best = 0;
        let bestD = Infinity;
        cards.forEach((c, i) => {
            const d = Math.abs(c.offsetLeft + c.offsetWidth / 2 + x - mid);
            if (d < bestD) {
                bestD = d;
                best = i;
            }
        });
        if (best !== activeCard) {
            activeCard = best;
            cards.forEach((c, i) => c.classList.toggle('is-active', i === best));
            if (projCur) projCur.textContent = pad2(best + 1);
        }
    }

    /* ---------------- Loop de scroll (um rAF por quadro) ---------------- */

    let ticking = false;
    function onScroll() {
        if (ticking) return;
        ticking = true;
        requestAnimationFrame(() => {
            ticking = false;
            updateSkills();
            updateProjects();
        });
    }

    function relayout() {
        layoutProjects();
        skillStep = -2;
        updateSkills();
        updateProjects();
    }

    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', relayout);
    window.addEventListener('load', relayout);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(relayout);
    relayout();
})();
