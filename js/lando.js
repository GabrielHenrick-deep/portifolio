/*
 * Preloader e menu em tela cheia.
 * Classic script (defer): roda antes do DOMContentLoaded, então registra seus listeners
 * antes do script.js (o menu fecha antes da rolagem suave das âncoras).
 */
(() => {
    const html = document.documentElement;
    const $ = (sel, root = document) => root.querySelector(sel);
    const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    /* ------------------------------ Preloader ------------------------------ */

    const pre = $('#preloader');
    const count = $('#pre-count');
    const bar = $('#pre-bar');

    function finishLoading() {
        html.classList.remove('is-loading');
        window.dispatchEvent(new Event('preloader:done'));
    }

    if (pre && html.classList.contains('is-loading')) {
        const MIN_MS = 1500;
        const MAX_MS = 6000;
        const t0 = performance.now();
        let loaded = document.readyState === 'complete';
        let p = 0;
        let done = false;
        window.addEventListener('load', () => { loaded = true; });

        function frame(now) {
            const elapsed = now - t0;
            // 90% simulados; os últimos 10% só quando a página e a cena 3D estão prontas
            const sceneReady = window.__carReady === true || window.__noWebgl === true || document.body.classList.contains('no-webgl');
            const target = loaded && sceneReady ? 1 : Math.min(0.9, elapsed / 2200);
            p += (target - p) * 0.08;
            if (target === 1 && p > 0.985) p = 1;

            pre.style.setProperty('--p', p.toFixed(4));
            if (count) count.textContent = String(Math.round(p * 100));
            if (bar) bar.style.transform = `scaleX(${p.toFixed(4)})`;

            const timeout = elapsed > MAX_MS;
            if (!done && ((p >= 1 && elapsed > MIN_MS) || timeout)) {
                done = true;
                pre.classList.add('is-done');
                finishLoading();
                setTimeout(() => pre.remove(), 1100);
                return;
            }
            requestAnimationFrame(frame);
        }
        requestAnimationFrame(frame);
    } else if (pre) {
        pre.remove();
    }

    /* ------------------------ Menu em tela cheia ------------------------ */

    const menu = $('#menu');
    const btn = $('#menu-btn');
    const hint = $('#menu-hint');
    const clock = $('#menu-clock');
    const HINT_DEFAULT = hint ? hint.textContent : '';
    let clockTimer = null;
    let opener = null;

    function tick() {
        if (!clock) return;
        try {
            clock.textContent = new Intl.DateTimeFormat('pt-BR', {
                hour: '2-digit', minute: '2-digit', second: '2-digit', timeZone: 'America/Sao_Paulo',
            }).format(new Date());
        } catch (err) {
            clock.textContent = new Date().toLocaleTimeString('pt-BR');
        }
    }

    const focusables = () => $$('a[href], button:not([disabled])', menu).filter((el) => el.offsetParent !== null);

    function openMenu() {
        if (!menu || !menu.hidden) return;
        opener = document.activeElement;
        menu.hidden = false;
        html.classList.add('menu-open');
        btn.setAttribute('aria-expanded', 'true');
        tick();
        clockTimer = setInterval(tick, 1000);
        requestAnimationFrame(() => {
            menu.classList.add('is-open');
            const first = $('.menu-link', menu);
            if (first) first.focus({ preventScroll: true });
        });
    }

    function closeMenu(restoreFocus = true) {
        if (!menu || menu.hidden) return;
        menu.classList.remove('is-open');
        html.classList.remove('menu-open');
        btn.setAttribute('aria-expanded', 'false');
        clearInterval(clockTimer);
        if (hint) hint.textContent = HINT_DEFAULT;
        setTimeout(() => { if (!menu.classList.contains('is-open')) menu.hidden = true; }, reduced ? 0 : 520);
        if (restoreFocus && opener && document.contains(opener)) opener.focus({ preventScroll: true });
    }

    if (menu && btn) {
        btn.addEventListener('click', () => (menu.hidden ? openMenu() : closeMenu()));

        menu.addEventListener('click', (e) => {
            if (e.target.closest('[data-menu-close]')) closeMenu();
            // Navegar por âncora: fecha sem devolver o foco (o script.js move o foco para a seção)
            if (e.target.closest('.menu-link')) closeMenu(false);
        });

        // Dica à direita muda conforme o link em destaque
        $$('.menu-link', menu).forEach((a) => {
            const show = () => { if (hint) hint.textContent = a.dataset.hint || HINT_DEFAULT; };
            a.addEventListener('pointerenter', show);
            a.addEventListener('focus', show);
        });

        document.addEventListener('keydown', (e) => {
            if (menu.hidden) return;
            if (e.key === 'Escape') {
                e.preventDefault();
                closeMenu();
            } else if (e.key === 'Tab') {
                const items = focusables();
                if (!items.length) return;
                const first = items[0];
                const last = items[items.length - 1];
                if (e.shiftKey && document.activeElement === first) {
                    e.preventDefault();
                    last.focus();
                } else if (!e.shiftKey && document.activeElement === last) {
                    e.preventDefault();
                    first.focus();
                }
            }
        });
    }
})();
