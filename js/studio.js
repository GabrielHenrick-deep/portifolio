import * as THREE from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';

/*
 * Estúdio do carro: chão escuro reflexivo (Hero) e Pit Lane (Contato).
 * Tudo vive no `root` do carro, então acompanha posição/escala da coreografia.
 * O Reflector re-renderiza a cena: só fica visível quando a seção precisa dele.
 */

const FLOOR_RADIUS = 7;

const FloorShader = {
    name: 'StudioFloor',
    uniforms: {
        color: { value: null },
        tDiffuse: { value: null },
        textureMatrix: { value: null },
        uStrength: { value: 1 },
        uRadius: { value: FLOOR_RADIUS },
    },
    vertexShader: /* glsl */`
        uniform mat4 textureMatrix;
        varying vec4 vUv;
        varying vec2 vPos;
        void main() {
            vUv = textureMatrix * vec4(position, 1.0);
            vPos = position.xy;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
    `,
    fragmentShader: /* glsl */`
        uniform vec3 color;
        uniform sampler2D tDiffuse;
        uniform float uStrength;
        uniform float uRadius;
        varying vec4 vUv;
        varying vec2 vPos;
        void main() {
            vec2 uv = vUv.xy / vUv.w;
            // Desfoque barato de 5 taps: reflexo "molhado", sem espelho perfeito
            vec2 o = vec2(0.0035, 0.0055);
            vec3 r = texture2D(tDiffuse, uv).rgb * 0.4
                + texture2D(tDiffuse, uv + vec2(o.x, 0.0)).rgb * 0.15
                + texture2D(tDiffuse, uv - vec2(o.x, 0.0)).rgb * 0.15
                + texture2D(tDiffuse, uv + vec2(0.0, o.y)).rgb * 0.15
                + texture2D(tDiffuse, uv - vec2(0.0, o.y)).rgb * 0.15;

            float d = length(vPos) / uRadius;
            float fade = 1.0 - smoothstep(0.3, 1.0, d);
            vec3 col = color + r * 0.42 * uStrength;
            col += vec3(1.0, 0.77, 0.0) * 0.045 * (1.0 - smoothstep(0.0, 0.55, d)) * uStrength;

            gl_FragColor = vec4(col, fade * 0.94 * uStrength);
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
        }
    `,
};

function radialTexture() {
    const size = 256;
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = size;
    const ctx = canvas.getContext('2d');
    const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    g.addColorStop(0, 'rgba(255,196,0,0.10)');
    g.addColorStop(0.4, 'rgba(20,22,26,0.7)');
    g.addColorStop(1, 'rgba(10,11,13,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
}

// Box de pit: contorno âmbar + eixo tracejado + "PIT"
function pitTexture() {
    const w = 512;
    const h = 1024;
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');

    ctx.strokeStyle = '#ffc400';
    ctx.lineWidth = 8;
    ctx.strokeRect(70, 90, w - 140, h - 180);

    ctx.strokeStyle = 'rgba(236,238,241,0.55)';
    ctx.lineWidth = 4;
    ctx.setLineDash([36, 28]);
    ctx.beginPath();
    ctx.moveTo(w / 2, 40);
    ctx.lineTo(w / 2, h - 40);
    ctx.stroke();

    ctx.setLineDash([]);
    ctx.fillStyle = 'rgba(255,196,0,0.9)';
    ctx.font = '700 64px "Titillium Web", Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('PIT', w / 2, h - 130);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    return tex;
}

export function createStudio(root, { reflections = true } = {}) {
    const group = new THREE.Group();
    group.name = 'studio';
    root.add(group);

    // Chão reflexivo (alta qualidade) — criado sob demanda para não gastar GPU em mobile
    let reflector = null;
    function buildReflector() {
        const size = Math.min(window.devicePixelRatio, 1.5);
        reflector = new Reflector(new THREE.CircleGeometry(FLOOR_RADIUS, 64), {
            color: new THREE.Color(0x0a0b0d),
            textureWidth: Math.round(window.innerWidth * 0.5 * size),
            textureHeight: Math.round(window.innerHeight * 0.5 * size),
            clipBias: 0.003,
            shader: FloorShader,
            multisample: 0,
        });
        reflector.rotation.x = -Math.PI / 2;
        reflector.position.y = -0.004;
        reflector.material.transparent = true;
        reflector.material.depthWrite = false;
        reflector.renderOrder = -1;
        group.add(reflector);
    }

    // Fallback sem reflexo (mobile / modo performance)
    const disc = new THREE.Mesh(
        new THREE.CircleGeometry(FLOOR_RADIUS, 48),
        new THREE.MeshBasicMaterial({ map: radialTexture(), transparent: true, depthWrite: false, toneMapped: false })
    );
    disc.rotation.x = -Math.PI / 2;
    disc.position.y = -0.004;
    disc.renderOrder = -1;
    group.add(disc);

    // Pit lane
    const pit = new THREE.Group();
    const pitMat = new THREE.MeshBasicMaterial({ map: pitTexture(), transparent: true, depthWrite: false, toneMapped: false, opacity: 0 });
    const pitPlane = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 8.4), pitMat);
    pitPlane.rotation.x = -Math.PI / 2;
    pitPlane.position.y = 0.003;
    const barMat = new THREE.MeshBasicMaterial({ color: 0xffc400, toneMapped: false, transparent: true, opacity: 0 });
    const barGeo = new THREE.BoxGeometry(0.06, 0.04, 7.6);
    for (const s of [-1, 1]) {
        const bar = new THREE.Mesh(barGeo, barMat);
        bar.position.set(s * 1.85, 0.02, 0);
        pit.add(bar);
    }
    pit.add(pitPlane);
    pit.visible = false;
    group.add(pit);

    let useReflections = reflections;
    if (useReflections) buildReflector();

    const api = {
        group,
        get reflections() {
            return useReflections;
        },
        setReflections(on) {
            if (on === useReflections) return;
            useReflections = on;
            if (on && !reflector) buildReflector();
        },
        // Chamado a cada frame com a pose atual (floor: 0..1, pit: 0..1)
        update(pose) {
            const showReflection = useReflections && reflector && pose.floor > 0.03;
            if (reflector) {
                reflector.visible = showReflection;
                reflector.material.uniforms.uStrength.value = pose.floor;
            }
            disc.visible = !showReflection && pose.floor > 0.03;
            disc.material.opacity = pose.floor;

            pit.visible = pose.pit > 0.01;
            pitMat.opacity = pose.pit;
            barMat.opacity = pose.pit * 0.9;
        },
        resize(width, height, pixelRatio) {
            if (!reflector) return;
            const rt = reflector.getRenderTarget();
            const k = Math.min(pixelRatio, 1.5) * 0.5;
            rt.setSize(Math.round(width * k), Math.round(height * k));
        },
        dispose() {
            group.traverse((o) => {
                if (o.geometry) o.geometry.dispose();
                const mats = Array.isArray(o.material) ? o.material : o.material ? [o.material] : [];
                for (const m of mats) {
                    if (m.map) m.map.dispose();
                    m.dispose();
                }
            });
            if (reflector) reflector.dispose();
            root.remove(group);
        },
    };
    return api;
}
