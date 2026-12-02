/*
 * Case studies de engenharia: drawer com arquitetura interativa, telemetria e preview.
 *
 * Os dados abaixo vêm dos próprios repositórios (README, docker-compose, rotas, linguagens
 * medidas pelo GitHub). Nada é inventado: números de desempenho (FPS, acurácia, latência...)
 * só aparecem se você preencher `metrics`:
 *
 *   metrics: [{ label: 'Acurácia', value: '94', unit: '%', note: 'conjunto de teste, n=500' }]
 *
 * Preview em vídeo/GIF: aponte `media` para um arquivo seu:
 *
 *   media: { type: 'video', src: 'assets/media/parkingai.mp4', poster: 'assets/media/parkingai.jpg' }
 *   media: { type: 'image', src: 'assets/media/parkingai.gif', alt: '...' }
 */

const CASES = {
    'grva-frontend': {
        eyebrow: '2025 // Frontend',
        title: 'GRVA Site — Frontend',
        summary: 'Vitrine digital do GRVA UFU para divulgar projetos, membros e publicações, além de servir como canal para atrair talentos e oportunidades.',
        repo: 'https://github.com/GabrielHenrick-deep/grva-site-frontend',
        demo: { url: 'https://youtu.be/P8gm-dzsUvg', label: 'Demo em vídeo' },
        media: null,
        flow: ['fetch · JSON', 'build · deploy'],
        layers: [
            { name: 'Interface · React + TypeScript', nodes: [
                { id: 'pages', label: 'Pages & rotas', tech: 'src/pages · src/routes', desc: 'Páginas como membros e perfil do pesquisador, com roteamento no cliente.' },
                { id: 'comp', label: 'Componentes', tech: 'Tailwind CSS', desc: 'Interface responsiva e componentes reutilizáveis estilizados com Tailwind.' },
            ] },
            { name: 'Dados', nodes: [
                { id: 'api', label: 'Cliente da API', tech: 'src/api · src/types', desc: 'Camada de acesso à API Laravel com tipos TypeScript para as respostas.' },
                { id: 'back', label: 'grva-site-backend', tech: 'Laravel 10 · REST', desc: 'Fonte de todo o conteúdo exibido no site.' },
            ] },
            { name: 'Build & Deploy', nodes: [
                { id: 'vite', label: 'Vite', tech: 'bundler', desc: 'Build rápido e servidor de desenvolvimento com HMR.' },
                { id: 'gha', label: 'GitHub Actions', tech: 'deploy.yml', desc: 'Workflow de deploy do repositório (.github/workflows/deploy.yml).' },
            ] },
        ],
        languages: { TypeScript: 151641, JavaScript: 1032, CSS: 541, HTML: 369 },
        highlights: [
            'Quase todo o código em TypeScript, com tipos para o contrato da API',
            'Workflow de deploy com GitHub Actions',
            'Lint com ESLint e build com Vite',
        ],
        metrics: [],
    },

    parkingai: {
        eyebrow: '2025 // App mobile + IA',
        title: 'ParkingAI',
        summary: 'Aplicativo de reservas de vagas de estacionamento assistido por IA. O app já cobre cadastro, veículos, detalhes de vaga e reserva; a alocação inteligente está no roadmap.',
        repo: 'https://github.com/GabrielHenrick-deep/ParkingAI',
        media: null,
        flow: ['REST · JSON', 'SQL · features'],
        layers: [
            { name: 'App mobile', nodes: [
                { id: 'cordova', label: 'Apache Cordova', tech: 'HTML · CSS · JS', desc: 'App híbrido: login, cadastro, home, cadastro de veículos, detalhes da vaga, popup e carrinho de reservas.' },
            ] },
            { name: 'API', nodes: [
                { id: 'node', label: 'Node.js + Express', tech: 'REST', desc: 'Back-end do aplicativo, feito em Node.js com Express.' },
            ] },
            { name: 'Dados & IA', nodes: [
                { id: 'pg', label: 'PostgreSQL', tech: 'reservas · vagas · usuários', desc: 'Banco de dados relacional do projeto.' },
                { id: 'ml', label: 'Machine Learning', tech: 'análise e predição de vagas', status: 'Roadmap', desc: 'Modelos para sugerir a melhor vaga por padrão de uso, horário e preferências. Em evolução: ainda não está em produção.' },
            ] },
        ],
        languages: { Java: 316928, CSS: 300646, HTML: 94261, JavaScript: 31416, 'Objective-C': 17854 },
        languagesNote: 'A parte em Java/Objective-C vem das plataformas nativas geradas pelo Cordova.',
        highlights: [
            'Fluxo completo de reserva: cadastro, veículos, detalhes da vaga e carrinho',
            'API Node/Express com PostgreSQL',
            'Camada de IA planejada para alocação e predição de vagas',
        ],
        metrics: [],
    },

    hackatonufu: {
        eyebrow: '2025 // Hackathon',
        title: 'JurisAI — HackatonUFU',
        summary: 'IA aplicada ao Direito: um agente faz o atendimento prévio e a triagem do cliente, outro apoia o advogado e um terceiro simplifica a linguagem jurídica e mantém o cliente informado.',
        repo: 'https://github.com/GabrielHenrick-deep/HackatonUFU',
        media: null,
        flow: ['HTTP', 'fluxos de agentes'],
        layers: [
            { name: 'Frontend', nodes: [
                { id: 'next', label: 'Next.js', tech: 'TypeScript', desc: 'Interface web do projeto (pasta frontend/), em Next.js.' },
            ] },
            { name: 'API', nodes: [
                { id: 'node', label: 'Node.js', tech: 'repositório HackatonBACK', desc: 'API/back-end do projeto, mantido em repositório separado (HackatonBACK).' },
            ] },
            { name: 'Agentes · Langflow', nodes: [
                { id: 'a1', label: 'Agente 1', tech: 'triagem', desc: 'Atendimento prévio do cliente e direcionamento ao profissional correto.' },
                { id: 'a2', label: 'Agente 2', tech: 'apoio ao advogado', desc: 'Ajuda o advogado a entender e orientar melhor o cliente atendido.' },
                { id: 'a3', label: 'Agente 3', tech: 'linguagem simples', desc: 'Simplifica documentos jurídicos e informa o cliente a cada etapa do processo.' },
            ] },
            { name: 'Infra', nodes: [
                { id: 'oci', label: 'Oracle Cloud', tech: 'VM Linux', desc: 'Langflow, API e frontend são executados em servidor Linux na Oracle Cloud.' },
            ] },
        ],
        languages: { TypeScript: 58870, CSS: 4116, JavaScript: 474 },
        highlights: [
            'Três agentes de IA com papéis distintos orquestrados no Langflow',
            'Frontend, API e agentes executados em servidor na Oracle Cloud',
            'Projeto desenvolvido durante hackathon na UFU',
        ],
        metrics: [],
    },
};

const ic = (name, cls = '') => `<svg class="ic ${cls}" aria-hidden="true"><use href="#i-${name}"/></svg>`;
const GH_ICON = `<i class="bi" aria-hidden="true" style="--src:url('https://cdn.jsdelivr.net/npm/simple-icons@11.14.0/icons/github.svg')"></i>`;

// Ícone da camada (pelo nome) e do bloco (logo da marca quando reconhecida)
function layerIcon(name) {
    const n = name.toLowerCase();
    if (/agente|ia/.test(n)) return 'sparkles';
    if (/api/.test(n)) return 'server';
    if (/dados|banco/.test(n)) return 'database';
    if (/infra|build|deploy/.test(n)) return 'infinity';
    if (/mobile/.test(n)) return 'headset';
    return 'layout';
}

function nodeIcon(label, layer) {
    const found = window.Icons?.find(label);
    return found ? found.outerHTML : ic(layerIcon(layer));
}

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/* ------------------------------- Renderização ------------------------------ */

function renderMedia(c) {
    const m = c.media;
    if (m?.type === 'video') {
        return `<video controls muted playsinline preload="none" ${m.poster ? `poster="${esc(m.poster)}"` : ''}><source src="${esc(m.src)}"></video>`;
    }
    if (m?.type === 'image') {
        return `<img src="${esc(m.src)}" alt="${esc(m.alt || c.title)}" loading="lazy" decoding="async" />`;
    }
    return `<div class="case-media-empty">${ic('play')}<p>Preview em vídeo/GIF em breve</p></div>`;
}

function renderArchitecture(c) {
    const layers = c.layers.map((layer, i) => {
        const nodes = layer.nodes.map((n) => `
            <button type="button" class="case-node" data-node="${esc(n.id)}" aria-pressed="false">
                <span class="case-node-name">${nodeIcon(n.label, layer.name)}<span>${esc(n.label)}</span>${n.status ? `<em>${esc(n.status)}</em>` : ''}</span>
                <span class="case-node-tech">${esc(n.tech)}</span>
            </button>`).join('');
        const arrow = i < c.layers.length - 1
            ? `<div class="case-flow" aria-hidden="true"><span>${esc(c.flow[Math.min(i, c.flow.length - 1)] || '')}</span></div>`
            : '';
        return `<div class="case-layer"><h5>${ic(layerIcon(layer.name))}${esc(layer.name)}</h5><div class="case-nodes">${nodes}</div></div>${arrow}`;
    }).join('');
    return `<div class="case-arch">${layers}</div><p class="case-node-detail" id="case-node-detail" aria-live="polite">Selecione um bloco para ver o que ele faz.</p>`;
}

function renderLanguages(c) {
    const total = Object.values(c.languages).reduce((a, b) => a + b, 0);
    const entries = Object.entries(c.languages).map(([name, bytes], i) => ({ name, pct: (bytes / total) * 100, i }));
    const bar = entries.map((e) => `<span class="lang-seg lang-${e.i % 5}" style="width:${e.pct.toFixed(2)}%" title="${esc(e.name)} ${e.pct.toFixed(1)}%"></span>`).join('');
    const legend = entries.map((e) => `<li><i class="lang-dot lang-${e.i % 5}"></i>${esc(e.name)} <b>${e.pct.toFixed(1)}%</b></li>`).join('');
    return `<div class="lang-bar" role="img" aria-label="Composição do código por linguagem">${bar}</div><ul class="lang-legend">${legend}</ul>${c.languagesNote ? `<p class="case-note">${esc(c.languagesNote)}</p>` : ''}`;
}

function renderMetrics(c) {
    if (!c.metrics?.length) return '';
    return `<div class="case-metrics">${c.metrics.map((m) => `
        <div class="case-metric"><span class="case-metric-value">${esc(m.value)}<small>${esc(m.unit || '')}</small></span><span class="case-metric-label">${esc(m.label)}</span>${m.note ? `<span class="case-metric-note">${esc(m.note)}</span>` : ''}</div>`).join('')}</div>`;
}

function renderCase(c) {
    const demo = c.demo ? `<a class="btn btn-primary" href="${esc(c.demo.url)}" target="_blank" rel="noopener noreferrer"><span>${ic('play')}${esc(c.demo.label || 'Live Demo')}</span></a>` : '';
    return `
        <p class="case-summary">${esc(c.summary)}</p>
        ${c.role ? `<p class="case-role"><b>Meu papel</b> ${esc(c.role)}</p>` : ''}
        <figure class="case-media">${renderMedia(c)}</figure>
        <section aria-labelledby="case-h-arch"><h4 id="case-h-arch">${ic('layers')}Arquitetura</h4>${renderArchitecture(c)}</section>
        <section aria-labelledby="case-h-tel"><h4 id="case-h-tel">${ic('gauge')}Telemetria</h4>
            ${renderMetrics(c)}
            <h5 class="case-sub">Composição do código <small>(medido pelo GitHub)</small></h5>${renderLanguages(c)}
            <ul class="case-highlights">${c.highlights.map((h) => `<li>${ic('check')}<span>${esc(h)}</span></li>`).join('')}</ul>
        </section>
        <div class="case-actions">${demo}<a class="btn btn-outline" href="${esc(c.repo)}" target="_blank" rel="noopener noreferrer"><span>${GH_ICON}Repositório ${ic('arrow-up-right')}</span></a></div>`;
}

/* --------------------------------- Drawer --------------------------------- */

const drawer = document.getElementById('case-drawer');
if (drawer) {
    const panel = drawer.querySelector('.case-panel');
    const body = document.getElementById('case-body');
    const title = document.getElementById('case-title');
    const eyebrow = document.getElementById('case-eyebrow');
    const root = document.documentElement;
    let opener = null;
    let current = null;
    let closeTimer = null;

    const focusables = () => [...panel.querySelectorAll('a[href], button:not([disabled]), video[controls], [tabindex]:not([tabindex="-1"])')];

    function selectNode(btn) {
        const c = CASES[current];
        const id = btn.dataset.node;
        const node = c.layers.flatMap((l) => l.nodes).find((n) => n.id === id);
        panel.querySelectorAll('.case-node').forEach((b) => {
            const on = b === btn;
            b.setAttribute('aria-pressed', String(on));
            b.classList.toggle('is-active', on);
        });
        document.getElementById('case-node-detail').textContent = `${node.label}: ${node.desc}`;
    }

    function open(id, from) {
        const c = CASES[id];
        if (!c) return;
        clearTimeout(closeTimer);
        current = id;
        opener = from || document.activeElement;
        eyebrow.textContent = c.eyebrow;
        title.textContent = c.title;
        body.innerHTML = renderCase(c);
        body.scrollTop = 0;
        panel.scrollTop = 0;
        drawer.hidden = false;
        root.classList.add('case-open');
        // próximo frame: dispara a transição de entrada
        requestAnimationFrame(() => {
            drawer.classList.add('is-open');
            panel.focus({ preventScroll: true });
        });
        window.dispatchEvent(new CustomEvent('case:open', { detail: { id } }));
    }

    function close() {
        if (drawer.hidden) return;
        drawer.classList.remove('is-open');
        root.classList.remove('case-open');
        body.querySelector('video')?.pause();
        closeTimer = setTimeout(() => {
            drawer.hidden = true;
            body.replaceChildren();
        }, 300);
        if (opener && document.contains(opener)) opener.focus({ preventScroll: true });
        window.dispatchEvent(new CustomEvent('case:close'));
    }

    // Abrir: botão "Case study" ou clique no card (fora de links/botões)
    document.addEventListener('click', (e) => {
        const trigger = e.target.closest('[data-case]');
        if (trigger) {
            open(trigger.dataset.case, trigger);
            return;
        }
        const row = e.target.closest('[data-case-row]');
        if (row && !e.target.closest('a, button')) open(row.dataset.caseRow, row.querySelector('[data-case]'));
    });

    drawer.addEventListener('click', (e) => {
        if (e.target.closest('[data-case-close]')) close();
        const node = e.target.closest('.case-node');
        if (node) selectNode(node);
    });

    document.addEventListener('keydown', (e) => {
        if (drawer.hidden) return;
        if (e.key === 'Escape') {
            e.preventDefault();
            close();
        } else if (e.key === 'Tab') {
            // Prende o foco dentro do drawer
            const items = focusables();
            if (!items.length) return;
            const first = items[0];
            const last = items[items.length - 1];
            if (e.shiftKey && (document.activeElement === first || document.activeElement === panel)) {
                e.preventDefault();
                last.focus();
            } else if (!e.shiftKey && document.activeElement === last) {
                e.preventDefault();
                first.focus();
            }
        }
    });
}
