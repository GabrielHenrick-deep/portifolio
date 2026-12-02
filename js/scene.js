import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { createCarStage, ANCHORS } from './car.js?v=20261209';
import { createStudio } from './studio.js?v=20261209';
import { createAnnotations } from './annotations.js?v=20261209';
import { createQualityGovernor } from './quality.js?v=20261209';
import { createPip } from './pip.js?v=20261209';
import { createPost } from './post.js?v=20261209';
import { createCircuit } from './circuit.js?v=20261209';
import { pose } from './poses.js?v=20261209';

/*
 * Cena 3D: um F1 procedural (js/car.js) sobre o fundo escuro da página.
 *
 * Coreografia: js/poses.js (poses por seção) + js/choreography.js (GSAP ScrollTrigger)
 * mutam `pose`; este arquivo só lê e aplica (câmera, carro, estúdio, anotações).
 */

const container = document.getElementById('three-container');
const osReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
// Modo performance (botão do HUD): mesma economia do "reduzir movimento" do sistema + qualidade mínima.
// A classe é aplicada no <head> a partir do localStorage, antes do primeiro paint.
let perfMode = document.documentElement.classList.contains('perf-mode');
let reducedMotion = osReducedMotion || perfMode;

let renderer;
try {
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
} catch (err) {
    document.body.classList.add('no-webgl');
    throw err;
}

renderer.setSize(container.clientWidth, container.clientHeight);
const MAX_DPR = Math.min(window.devicePixelRatio, window.innerWidth < 768 ? 1.25 : 1.75);
renderer.setPixelRatio(MAX_DPR);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.autoClear = false;
renderer.info.autoReset = false; // vários renders por frame (PiP, reflexo, carro): somamos tudo
container.appendChild(renderer.domElement);

/* ----------------------------- Interatividade ----------------------------- */

const mouse = { x: 0, y: 0 };
const pointer = { x: 0, y: 0 };
let simTime = 0;

document.addEventListener('mousemove', (e) => {
    pointer.x = (e.clientX / window.innerWidth - 0.5) * 2;
    pointer.y = (e.clientY / window.innerHeight - 0.5) * 2;
}, { passive: true });

// Sem loop (movimento reduzido): re-renderiza só quando o scroll muda
let staticFramePending = false;
function requestStaticFrame() {
    if (!reducedMotion || staticFramePending) return;
    staticFramePending = true;
    requestAnimationFrame(() => {
        staticFramePending = false;
        updateMouse();
        updateStage(0, true);
        render();
    });
}
window.addEventListener('scroll', requestStaticFrame, { passive: true });

// Suaviza o cursor (-1..1) usado pelas rim lights e pelo balanço do carro
function updateMouse() {
    mouse.x += (pointer.x - mouse.x) * 0.05;
    mouse.y += (pointer.y - mouse.y) * 0.05;
}

/* ------------------------------ Carro de F1 ------------------------------- */

const stage = createCarStage(renderer, RoomEnvironment);
window.__carReady = true;
const WHEEL_RADIUS = 0.36;

// Estúdio (chão reflexivo + pit lane) e anotações 3D
const studio = createStudio(stage.root, { reflections: window.innerWidth >= 960 });
// Traçado de Interlagos em 3D (aparece na cena de Skills, na área livre à direita/abaixo do carro)
const circuit = createCircuit();
stage.scene.add(circuit.group);
const circFwd = new THREE.Vector3();
const circRight = new THREE.Vector3();
const circUp = new THREE.Vector3();
const WORLD_UP = new THREE.Vector3(0, 1, 0);
const CIRCUIT = { x: 0.54, y: -0.02, width: 0.3, tilt: 0.9 }; // âncora em NDC, largura (fração da tela), inclinação

function placeCircuit(t, dt) {
    circuit.update(t, pose.circuit, dt);
    if (!circuit.group.visible) return;
    const cam = stage.camera;
    cam.updateMatrixWorld();
    cam.getWorldDirection(circFwd);
    circRight.crossVectors(circFwd, WORLD_UP).normalize();
    circUp.crossVectors(circRight, circFwd).normalize();
    const D = 8;
    const halfH = D * Math.tan(THREE.MathUtils.degToRad(cam.fov / 2));
    const halfW = halfH * cam.aspect;
    circuit.group.position.copy(cam.position)
        .addScaledVector(circFwd, D)
        .addScaledVector(circRight, CIRCUIT.x * halfW)
        .addScaledVector(circUp, CIRCUIT.y * halfH);
    circuit.group.scale.setScalar((CIRCUIT.width * 2 * halfW) / circuit.span);
    circuit.group.rotation.set(CIRCUIT.tilt, t * 0.12, 0, 'XYZ');
}

// Etiquetas das categorias ancoradas no meio de cada arco do traçado (mesma ordem das skills)
const ARC_ORDER = ['backend', 'frontend', 'vr', 'devops'];
const annotations = createAnnotations(
    document.getElementById('car-annotations'),
    stage,
    ANCHORS.map((a) => ({ id: a.id, world: (out) => circuit.arcPoint(ARC_ORDER.indexOf(a.id), out) })),
    { center: (out) => out.copy(circuit.group.position), distance: 100 }
);
// PiP do terminal: expira sozinho; em movimento reduzido (sem loop) pede um frame para sumir
const pip = createPip({
    el: document.getElementById('car-pip'),
    canvas: document.getElementById('car-pip-canvas'),
    label: document.getElementById('car-pip-label'),
    renderer,
    stage,
    onExpire: () => {
        if (reducedMotion) {
            updateStage(0, true);
            render();
        }
    },
});

// Câmera do carro: pose base (layoutStage) + close-up técnico (pose.focus) interpolados
const camBase = { pos: new THREE.Vector3(), look: new THREE.Vector3(), fov: 28 };
const CAM_FOCUS = { y: 1.6, z: 8.6, fov: 23, lookY: 0.9 };
const camLook = new THREE.Vector3();
let camFov = 0;

function layoutStage() {
    const w = container.clientWidth;
    const h = container.clientHeight;
    const cam = stage.camera;
    cam.aspect = w / h;
    if (w >= 960) {
        camBase.pos.set(0, 1.9, 11.5);
        camBase.look.set(0, 0.5, 0);
    } else {
        // Mobile: carro menor, na parte de baixo da tela
        camBase.pos.set(0, 2.6, cam.aspect < 0.8 ? 22 : 15);
        camBase.look.set(0, cam.aspect < 0.8 ? 2.6 : 1.8, 0);
    }
    camFov = 0; // força updateProjectionMatrix no próximo frame
}
layoutStage();

// Estado do carro aplicado por frame (objeto reutilizado: sem alocações no loop)
const drive = { x: 0, y: 0, yaw: -0.62, wobble: 1, spin: 0, scale: 1, opacity: 1, blueprint: 0, rim: 1 };
let lastStageTime = 0;
let lastX = null;

function updateStage(t, instant = false) {
    const dt = instant ? 1 / 60 : Math.min(Math.max(t - lastStageTime, 0), 0.05);
    lastStageTime = t;
    const cam = stage.camera;
    const wide = container.clientWidth >= 960;

    // Close-up técnico: dolly + FOV (só no desktop)
    const f = wide ? pose.focus : 0;
    cam.position.set(
        camBase.pos.x,
        camBase.pos.y + (CAM_FOCUS.y - camBase.pos.y) * f,
        camBase.pos.z + (CAM_FOCUS.z - camBase.pos.z) * f
    );
    const fov = camBase.fov + (CAM_FOCUS.fov - camBase.fov) * f;
    if (fov !== camFov) {
        camFov = fov;
        cam.fov = fov;
        cam.updateProjectionMatrix();
    }
    camLook.set(camBase.look.x, camBase.look.y + (CAM_FOCUS.lookY - camBase.look.y) * f, camBase.look.z);
    cam.lookAt(camLook);

    // pose.x é fração da meia-largura visível na distância atual da câmera
    const halfW = cam.position.z * Math.tan(THREE.MathUtils.degToRad(fov / 2)) * cam.aspect;
    drive.x = pose.x * halfW;
    drive.y = pose.y;
    drive.scale = pose.scale;
    drive.yaw = pose.yaw;
    drive.wobble = pose.wobble;
    drive.opacity = pose.opacity;
    drive.blueprint = pose.blueprint;
    drive.rim = pose.rim;

    // Rodas giram conforme a distância percorrida (rolamento sem deslizar)
    if (lastX !== null) drive.spin += (lastX - drive.x) / (WHEEL_RADIUS * drive.scale);
    lastX = drive.x;

    stage.update(t, mouse, drive, dt, instant);
    placeCircuit(t, dt);
    studio.update(pose);
    annotations.update(pose.annot, container.clientWidth, container.clientHeight);
}

/* --------------------- Comandos do HUD / terminal ------------------------ */

// Outros scripts disparam: window.dispatchEvent(new CustomEvent('car:command', { detail: { cmd, value } }))
window.addEventListener('car:command', (e) => {
    const { cmd, value, source } = e.detail || {};
    const state = stage.command(cmd, value);
    if (!state) return;
    if (source === 'terminal') pip.ping();
    window.dispatchEvent(new CustomEvent('car:state', { detail: state }));
    if (reducedMotion) {
        updateStage(0, true);
        render();
    }
});

// Arrastar no hero gira o carro; ao soltar ele volta suavemente à pose base
const hero = document.querySelector('.hero');
if (hero) {
    let last = null;
    hero.addEventListener('pointerdown', (e) => {
        if (e.pointerType !== 'mouse' || e.button !== 0 || e.target.closest('a, button, input')) return;
        last = { x: e.clientX, y: e.clientY };
        stage.drag.active = true;
        hero.classList.add('is-dragging');
        hero.setPointerCapture(e.pointerId);
    });
    hero.addEventListener('pointermove', (e) => {
        if (!last) return;
        stage.drag.yaw = Math.max(-1.4, Math.min(1.4, stage.drag.yaw + (e.clientX - last.x) * 0.008));
        stage.drag.pitch = Math.max(-0.35, Math.min(0.5, stage.drag.pitch + (e.clientY - last.y) * 0.005));
        last = { x: e.clientX, y: e.clientY };
        if (reducedMotion) {
            updateStage(0, true);
            render();
        }
    });
    const release = () => {
        last = null;
        stage.drag.active = false;
        hero.classList.remove('is-dragging');
    };
    hero.addEventListener('pointerup', release);
    hero.addEventListener('pointercancel', release);
}

let lastStatsAt = 0;

const postFx = { ca: 0, vignette: 0.3, dt: 1 / 60 };

// Aberração cromática leve proporcional à velocidade do scroll ("transições rápidas")
let lastScrollY = window.scrollY;
let scrollVel = 0;

let lastFxAt = performance.now();

function updatePostFx(dt) {
    // tempo real (não o dt limitado do loop): o decaimento da aberração não depende do FPS
    const now = performance.now();
    const real = Math.max((now - lastFxAt) / 1000, 0.001);
    lastFxAt = now;
    const y = window.scrollY;
    const vel = Math.abs(y - lastScrollY) / real;
    lastScrollY = y;
    scrollVel += (vel - scrollVel) * (1 - Math.exp(-real * 7));
    postFx.ca = reducedMotion ? 0 : Math.min(scrollVel / 3000, 1) * 0.0035;
    postFx.dt = dt;
    if (window.__fxOverride) Object.assign(postFx, window.__fxOverride); // debug
    window.__fx = postFx;
}

function render(dt = 1 / 60) {
    renderer.info.reset();
    pip.render(pose, drive, lastStageTime); // antes do clear: usa o canvas principal só como área de desenho
    if (post.active) {
        updatePostFx(dt);
        post.render(() => renderer.render(stage.scene, stage.camera), postFx);
    } else {
        renderer.clear();
        renderer.render(stage.scene, stage.camera);
    }
    emitStats();
}

// Telemetria para o HUD (2 Hz): evita mexer no DOM a cada frame
function emitStats() {
    const now = performance.now();
    if (now - lastStatsAt < 500) return;
    lastStatsAt = now;
    const { calls, triangles } = renderer.info.render;
    window.dispatchEvent(new CustomEvent('gfx:stats', {
        detail: {
            fps: rafId !== null ? governor.fps : null, // sem loop (modo estático) não há FPS
            calls,
            triangles,
            tier: governor.tier,
            post: post.active,
            dpr: renderer.getPixelRatio(),
        },
    }));
}

/* ------------------------- Qualidade adaptativa --------------------------- */

const post = createPost(renderer);
const POST_MAX_DPR = 1.5;

// Mede o frame e ajusta pixelRatio/reflexos. Fase 3 liga o botão "Modo Performance" aqui.
const governor = createQualityGovernor({
    maxDpr: MAX_DPR,
    startTier: 2,
    onChange({ dpr, reflections, tier }) {
        const w = container.clientWidth;
        const h = container.clientHeight;
        // Pós-processamento: só tier alto no desktop; DPR limitado a 1.5 (render targets MSAA são pesados)
        const wantPost = tier >= 2 && w >= 960;
        const effDpr = wantPost ? Math.min(dpr, POST_MAX_DPR) : dpr;
        renderer.setPixelRatio(effDpr);
        renderer.setSize(w, h);
        post.setEnabled(wantPost);
        post.resize();
        stage.setHdr(wantPost);
        studio.setReflections(reflections && w >= 960);
        studio.resize(w, h, effDpr);
        document.documentElement.dataset.gfx = String(governor.tier);
    },
});
governor.init();
window.__pose = pose; // debug: estado atual da coreografia
window.__gfx = governor; // debug: __gfx.setTier(0|1|2) / __gfx.setTier(null)

/* ---------------------------------- Loop ---------------------------------- */

const clock = new THREE.Clock(false);
let rafId = null;

function frame() {
    rafId = requestAnimationFrame(frame);
    const raw = clock.getDelta();
    governor.tick(raw * 1000);
    const dt = Math.min(raw, 0.05);
    simTime += dt;

    updateMouse();
    updateStage(simTime);

    render(dt);
}

function start() {
    if (rafId === null) {
        clock.start();
        frame();
    }
}

function stop() {
    if (rafId !== null) {
        cancelAnimationFrame(rafId);
        rafId = null;
        clock.stop();
    }
}

/* ---------------------------- Coreografia (GSAP) -------------------------- */

// Import dinâmico: se o CDN do GSAP falhar, o carro segue na pose do Hero e a cena não quebra
let choreography = null;
let createChoreography = null;

function mountChoreography() {
    if (!createChoreography) return;
    choreography?.dispose();
    choreography = createChoreography({ reducedMotion, onUpdate: requestStaticFrame });
    requestStaticFrame();
}

import('./choreography.js?v=20261209')
    .then((mod) => {
        createChoreography = mod.createChoreography;
        mountChoreography();
    })
    .catch((err) => console.warn('[scene] GSAP indisponível, coreografia desativada', err));

/* ----------------------- Modo performance / movimento --------------------- */

// Frame estático: sem loop de rAF, re-renderiza só quando o scroll/comando muda
function renderStatic() {
    updateMouse();
    updateStage(0, true);
    render();
}

function applyMotionMode() {
    reducedMotion = osReducedMotion || perfMode;
    if (reducedMotion) {
        stop();
        renderStatic();
    } else {
        start();
    }
}

function setPerformanceMode(on, persist = true) {
    perfMode = on;
    document.documentElement.classList.toggle('perf-mode', on);
    if (persist) {
        try {
            localStorage.setItem('perf-mode', on ? '1' : '0');
        } catch (err) { /* modo privado: segue sem persistir */ }
    }
    governor.setTier(on ? 0 : null); // 0 = DPR 1, sem reflexos; null = volta ao automático
    mountChoreography(); // scrub sem suavização quando reduz movimento
    applyMotionMode();
    window.dispatchEvent(new CustomEvent('perf:state', { detail: { on } }));
    lastStatsAt = 0;
    if (reducedMotion) render(); // atualiza o HUD no modo estático
}

// Passo da cena de Skills: destaca a anotação 3D da categoria ativa
window.addEventListener('skills:step', (e) => {
    annotations.setActive(e.detail.id);
    circuit.setActive(e.detail.index);
    requestStaticFrame();
});

window.addEventListener('perf:set', (e) => setPerformanceMode(Boolean(e.detail?.on)));
document.addEventListener('visibilitychange', () => {
    if (reducedMotion) return;
    if (document.hidden) stop();
    else start();
});

governor.setTier(perfMode ? 0 : null);
applyMotionMode();
window.dispatchEvent(new CustomEvent('perf:state', { detail: { on: perfMode } }));

let resizeTimer = null;
window.addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
        governor.init(); // reaplica a qualidade: tamanho, pixelRatio, pós-processamento e reflexos
        layoutStage();
        if (reducedMotion) {
            updateMouse();
            updateStage(0, true);
            render();
        }
    }, 150);
});

/* -------------------------------- Descarte -------------------------------- */

// Libera GPU ao sair (e em bfcache): geometrias, materiais, texturas e render targets
window.addEventListener('pagehide', (e) => {
    if (e.persisted) return; // bfcache: a página pode voltar, não destrói a cena
    stop();
    choreography?.dispose();
    annotations.dispose();
    circuit.dispose();
    pip.dispose();
    post.dispose();
    studio.dispose();
    stage.dispose();
    renderer.dispose();
});
