import * as THREE from 'three';

/*
 * Anotações 3D ancoradas em pontos da cena (Skills): peças do carro (local) ou arcos do
 * traçado (world(out) devolve a posição no mundo). Com `center`, as etiquetas se afastam
 * do centro do traçado em vez de usar deslocamentos fixos.
 * DOM em vez de CSS2DRenderer: sem segundo renderer, só transform (compositor) e
 * apenas enquanto a seção usa o efeito (pose.annot > 0).
 */

const OFFSETS = {
    frontend: { x: 140, y: -70 },
    vr: { x: 40, y: -78 },
    backend: { x: -60, y: -70 },
    devops: { x: -80, y: 36 },
};

export function createAnnotations(root, stage, anchors, { center = null, distance = 96 } = {}) {
    if (!root) return { update() {}, dispose() {} };

    const items = anchors.map((anchor) => {
        const el = root.querySelector(`[data-anchor="${anchor.id}"]`);
        const line = root.querySelector(`[data-line="${anchor.id}"]`);
        return el && line ? {
            id: anchor.id,
            el,
            line,
            local: anchor.local ? new THREE.Vector3(...anchor.local) : null,
            world: anchor.world || null,
            offset: OFFSETS[anchor.id] || { x: 60, y: -50 },
        } : null;
    }).filter(Boolean);

    const v = new THREE.Vector3();
    const c = new THREE.Vector3();
    let visible = false;
    let activeId = 'backend';

    function applyActive() {
        for (const it of items) {
            const on = it.id === activeId;
            it.el.classList.toggle('is-active', on);
            it.line.classList.toggle('is-active', on);
        }
    }

    applyActive();

    return {
        setActive(id) {
            activeId = id;
            applyActive();
        },
        // pose.annot: 0..1 — abaixo do limiar nada é projetado nem escrito no DOM
        update(annot, width, height) {
            const show = annot > 0.04;
            if (show !== visible) {
                visible = show;
                root.classList.toggle('is-visible', show);
            }
            if (!show) return;
            root.style.opacity = String(Math.min(1, annot * 1.4));

            stage.scene.updateMatrixWorld(true);
            stage.camera.updateMatrixWorld();

            let csx = 0;
            let csy = 0;
            if (center) {
                center(c);
                c.project(stage.camera);
                csx = (c.x * 0.5 + 0.5) * width;
                csy = (-c.y * 0.5 + 0.5) * height;
            }

            for (const it of items) {
                if (it.world) {
                    it.world(v);
                } else {
                    v.copy(it.local);
                    stage.turntable.localToWorld(v);
                }
                v.project(stage.camera);

                // Fora do enquadramento: some em vez de ficar preso na borda
                const hidden = v.z > 1 || Math.abs(v.x) > 0.96 || Math.abs(v.y) > 0.96;
                const sx = (v.x * 0.5 + 0.5) * width;
                const sy = (-v.y * 0.5 + 0.5) * height;
                let ox = it.offset.x;
                let oy = it.offset.y;
                if (center) {
                    const dx = sx - csx;
                    const dy = sy - csy;
                    const len = Math.hypot(dx, dy) || 1;
                    ox = (dx / len) * distance;
                    oy = (dy / len) * distance * 0.7;
                }
                const lx = sx + ox;
                const ly = sy + oy;

                it.el.style.transform = `translate3d(${lx}px, ${ly}px, 0) translate(-50%, -50%)`;
                it.el.hidden = hidden;
                it.line.setAttribute('x1', sx.toFixed(1));
                it.line.setAttribute('y1', sy.toFixed(1));
                it.line.setAttribute('x2', lx.toFixed(1));
                it.line.setAttribute('y2', ly.toFixed(1));
                it.line.style.display = hidden ? 'none' : '';
            }
        },
        dispose() {
            root.classList.remove('is-visible');
        },
    };
}
