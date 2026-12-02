/*
 * Ícones: logos de tecnologia (Simple Icons via CDN, coloridos com CSS mask) e ícones de
 * interface (sprite SVG inline no index.html). Aplica logos automaticamente nas tags de
 * stack (skills, projetos, faixa de tecnologias) e expõe window.Icons para outros scripts.
 */
(() => {
    const CDN = 'https://cdn.jsdelivr.net/npm/simple-icons@11.14.0/icons/';
    const SVG_NS = 'http://www.w3.org/2000/svg';

    // texto da tag (minúsculo) -> logo da marca
    const BRAND = {
        laravel: 'laravel', php: 'php', mysql: 'mysql', postgresql: 'postgresql',
        typescript: 'typescript', javascript: 'javascript', react: 'react',
        'html/css': 'html5', tailwind: 'tailwindcss', unity: 'unity', 'c#': 'csharp',
        'meta sdk': 'meta', docker: 'docker', linux: 'linux', nginx: 'nginx', aws: 'amazonaws',
        'ci/cd': 'githubactions', 'node.js': 'nodedotjs', 'next.js': 'nextdotjs',
        github: 'github', linkedin: 'linkedin', oracle: 'oracle', vite: 'vite',
        'github actions': 'githubactions', 'apache cordova': 'apachecordova', cordova: 'apachecordova',
    };

    // sem logo oficial disponível -> ícone genérico do sprite
    const GENERIC = {
        'rest apis': 'globe', openxr: 'headset', 'xr interaction': 'hand', java: 'code',
        ai: 'sparkles', 'machine learning': 'sparkles',
    };

    function brand(slug, cls = '') {
        const i = document.createElement('i');
        i.className = `bi ${cls}`.trim();
        i.setAttribute('aria-hidden', 'true');
        i.style.setProperty('--src', `url("${CDN}${slug}.svg")`);
        return i;
    }

    function ui(name, cls = '') {
        const svg = document.createElementNS(SVG_NS, 'svg');
        svg.setAttribute('class', `ic ${cls}`.trim());
        svg.setAttribute('aria-hidden', 'true');
        const use = document.createElementNS(SVG_NS, 'use');
        use.setAttribute('href', `#i-${name}`);
        svg.appendChild(use);
        return svg;
    }

    // Ícone para o texto de uma tecnologia (ou null)
    function tech(text) {
        const key = String(text).trim().toLowerCase();
        if (BRAND[key]) return brand(BRAND[key]);
        if (GENERIC[key]) return ui(GENERIC[key]);
        return null;
    }

    // Busca aproximada: "PostgreSQL 17", "Node.js + Express"... -> primeira marca contida no texto
    function find(text) {
        const t = String(text).toLowerCase();
        const key = Object.keys(BRAND).sort((x, y) => y.length - x.length).find((k) => t.includes(k));
        return key ? brand(BRAND[key]) : null;
    }

    window.Icons = { brand, ui, tech, find };

    function decorate(selector) {
        document.querySelectorAll(selector).forEach((el) => {
            if (el.querySelector('.bi, .ic')) return;
            const icon = tech(el.textContent);
            if (icon) el.prepend(icon);
        });
    }

    decorate('.skill-tag');
    decorate('.grid-tags li');
    decorate('.marquee-group span:not(.marquee-dot)');
})();
