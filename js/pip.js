import * as THREE from 'three';

/*
 * Mini-viewport (PiP) do terminal. Na seção Sobre o carro de fundo fica "fantasma";
 * quando um comando do terminal chega, este viewport mostra o mesmo carro sólido e
 * opaco com o efeito aplicado (heatmap, explode, DRS...).
 *
 * Usa o MESMO renderer/cena: renderiza uma região do canvas principal (scissor) e
 * copia para um <canvas> 2D do DOM antes do render normal limpar o buffer.
 * Sem segundo contexto WebGL, sem duplicar geometrias na GPU.
 */

const HOLD_MS = 8000;
const MODE_LABELS = { wire: 'WIREFRAME', heat: 'HEATMAP', explode: 'EXPLODED', drs: 'DRS', wind: 'TÚNEL' };

export function createPip({ el, canvas, label, renderer, stage, onExpire = () => {} }) {
    if (!el || !canvas) return { ping() {}, render() {}, dispose() {} };

    const ctx = canvas.getContext('2d');
    const cam = new THREE.PerspectiveCamera(28, 1.6, 0.1, 100);
    const size = new THREE.Vector2();
    let until = 0;
    let shown = false;
    let timer = null;
    let lastLabel = '';
    let pxW = 0;
    let pxH = 0;

    function setShown(on) {
        if (on === shown) return;
        shown = on;
        el.classList.toggle('is-on', on);
    }

    return {
        // Chamado quando um comando vem do terminal: mostra e (re)arma o timer de ocultar
        ping() {
            until = performance.now() + HOLD_MS;
            clearTimeout(timer);
            timer = setTimeout(onExpire, HOLD_MS + 50);
        },

        // pose.pip libera o PiP só na seção Sobre/Experiência; drive tem a posição do carro
        render(pose, drive, t) {
            const active = pose.pip > 0.5 && performance.now() < until;
            setShown(active);
            if (!active) return;

            const dpr = renderer.getPixelRatio();
            const w = el.clientWidth;
            const h = el.clientHeight;
            if (!w || !h) return;

            renderer.getSize(size);
            const cw = Math.min(Math.round(w * dpr), renderer.domElement.width);
            const ch = Math.min(Math.round(h * dpr), renderer.domElement.height);
            if (cw !== pxW || ch !== pxH) {
                pxW = canvas.width = cw;
                pxH = canvas.height = ch;
            }

            const text = Object.entries(MODE_LABELS)
                .filter(([k]) => stage.state[k])
                .map(([, v]) => v)
                .concat(stage.state.view !== 'default' ? [`CAM ${stage.state.view.toUpperCase()}`] : [])
                .join(' · ') || 'CAM · PADRÃO';
            if (text !== lastLabel) {
                lastLabel = text;
                label.textContent = text;
            }

            // Câmera frontal 3/4 centrada no carro (o carro de fundo está deslocado pela coreografia)
            cam.aspect = w / h;
            cam.updateProjectionMatrix();
            cam.position.set(drive.x, drive.y + 1.5, 9);
            cam.lookAt(drive.x, drive.y + 0.5 * drive.scale, 0);

            // Região inferior esquerda do canvas principal; o render normal limpa tudo em seguida
            renderer.setScissorTest(true);
            renderer.setViewport(0, 0, w, h);
            renderer.setScissor(0, 0, w, h);
            renderer.clear();
            const yaw = stage.state.view === 'default' ? -0.62 + Math.sin(t * 0.4) * 0.18 : undefined;
            stage.withOverride({ solid: true, yaw }, () => renderer.render(stage.scene, cam));

            ctx.clearRect(0, 0, cw, ch);
            ctx.drawImage(renderer.domElement, 0, renderer.domElement.height - ch, cw, ch, 0, 0, cw, ch);

            renderer.setScissorTest(false);
            renderer.setViewport(0, 0, size.x, size.y);
        },

        dispose() {
            clearTimeout(timer);
        },
    };
}
