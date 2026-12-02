import * as THREE from 'three';

/*
 * Traçado de Interlagos em 3D para a cena de Skills.
 * A volta é dividida em 4 arcos (um por categoria: Backend, Frontend, VR/XR, DevOps).
 * O arco da categoria ativa acende e um ponto luminoso percorre a volta conforme o scroll.
 * Vive na cena do carro (stage.scene) e só aparece quando pose.circuit > 0.
 */

// Interlagos, sentido anti-horário, índice 0 na reta dos boxes (x, z)
const TRACK = [
    -3.16, 5.13, -2.96, 5.89, -2.76, 6.66, -2.56, 7.42, -2.36, 8.19, -2.16, 8.96, -1.85, 9.68, -1.2, 10,
    -0.58, 9.53, 0.07, 9.18, 0.77, 9.55, 1.52, 9.77, 2.31, 9.74, 3.04, 9.46, 3.64, 8.94, 4.04, 8.27,
    4.29, 7.52, 4.52, 6.76, 4.73, 6, 4.92, 5.23, 5.12, 4.46, 5.31, 3.7, 5.5, 2.93, 5.7, 2.16,
    5.91, 1.4, 6.11, 0.63, 6.31, -0.13, 6.51, -0.9, 6.72, -1.66, 6.67, -2.42, 5.99, -2.76, 5.21, -2.92,
    4.43, -2.99, 3.67, -2.78, 3.05, -2.3, 2.55, -1.69, 2.08, -1.05, 1.61, -0.42, 1.15, 0.23, 0.7, 0.87,
    0.22, 1.5, -0.25, 2.14, -0.88, 2.59, -1.66, 2.6, -2.39, 2.31, -2.87, 1.71, -3.06, 0.94, -3.19, 0.16,
    -3.16, -0.62, -2.46, -0.75, -1.8, -0.33, -1.08, -0.53, -0.9, -1.27, -1.38, -1.89, -1.94, -2.45, -2.34, -3.12,
    -2.52, -3.89, -2.4, -4.63, -1.74, -4.36, -1.21, -3.77, -0.66, -3.2, 0.06, -2.91, 0.84, -2.96, 1.52, -3.36,
    1.98, -4, 2.4, -4.67, 2.81, -5.35, 3.23, -6.02, 3.01, -6.68, 2.27, -6.98, 1.53, -7.25, 0.75, -7.25,
    -0.03, -7.09, -0.78, -6.86, -1.5, -6.54, -2.19, -6.14, -2.76, -5.6, -3.13, -4.9, -3.35, -4.14, -3.53, -3.37,
    -3.67, -2.59, -3.86, -1.83, -4.04, -1.06, -4.21, -0.29, -4.21, 0.5, -4.09, 1.28, -3.9, 2.05, -3.72, 2.82,
    -3.53, 3.59, -3.35, 4.36,
];

const COLORS = [0xffc400, 0xff6a1a, 0xb05cff, 0x2bd46a]; // Backend, Frontend, VR/XR, DevOps
const SEGMENTS = COLORS.length;
const TRACK_SPAN = 14; // largura aproximada do traçado em unidades locais

export function createCircuit() {
    const group = new THREE.Group();
    group.name = 'circuit';
    group.visible = false;

    // Centraliza o traçado na origem
    let minX = Infinity;
    let maxX = -Infinity;
    let minZ = Infinity;
    let maxZ = -Infinity;
    for (let i = 0; i < TRACK.length; i += 2) {
        minX = Math.min(minX, TRACK[i]);
        maxX = Math.max(maxX, TRACK[i]);
        minZ = Math.min(minZ, TRACK[i + 1]);
        maxZ = Math.max(maxZ, TRACK[i + 1]);
    }
    const cx = (minX + maxX) / 2;
    const cz = (minZ + maxZ) / 2;
    const points = [];
    for (let i = 0; i < TRACK.length; i += 2) points.push(new THREE.Vector3(TRACK[i] - cx, 0, TRACK[i + 1] - cz));
    const curve = new THREE.CatmullRomCurve3(points, true, 'centripetal');

    const geometries = [];
    const materials = [];
    const track = (g, m) => {
        geometries.push(g);
        materials.push(m);
        return new THREE.Mesh(g, m);
    };

    // Asfalto: tubo achatado
    const asphaltMat = new THREE.MeshStandardMaterial({ color: 0x14161b, roughness: 0.75, metalness: 0.15, transparent: true });
    const asphalt = track(new THREE.TubeGeometry(curve, 700, 0.36, 6, true), asphaltMat);
    asphalt.scale.y = 0.16;
    group.add(asphalt);

    // Arcos neon, um por categoria
    const neon = [];
    for (let i = 0; i < SEGMENTS; i++) {
        const pts = [];
        const t0 = i / SEGMENTS;
        const t1 = (i + 1) / SEGMENTS;
        for (let k = 0; k <= 60; k++) {
            const p = curve.getPointAt(t0 + (t1 - t0) * (k / 60));
            pts.push(new THREE.Vector3(p.x, 0.07, p.z));
        }
        const seg = new THREE.CatmullRomCurve3(pts, false, 'centripetal');
        const mat = new THREE.MeshBasicMaterial({ color: COLORS[i], transparent: true, toneMapped: false });
        const mesh = track(new THREE.TubeGeometry(seg, 120, 0.14, 6, false), mat);
        group.add(mesh);
        neon.push(mat);
    }

    // Linha de largada/chegada
    const start = curve.getPointAt(0);
    const tan = curve.getTangentAt(0);
    const finishMat = new THREE.MeshBasicMaterial({ color: 0xf2f3f5, transparent: true, toneMapped: false });
    const finish = track(new THREE.BoxGeometry(0.16, 0.05, 1.1), finishMat);
    finish.position.set(start.x, 0.08, start.z);
    finish.rotation.y = Math.atan2(tan.x, tan.z);
    group.add(finish);

    // Carro de luz: ponto brilhante com halo
    const dotMat = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false, transparent: true });
    const haloMat = new THREE.MeshBasicMaterial({ color: 0xffc400, toneMapped: false, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
    const dot = track(new THREE.SphereGeometry(0.26, 16, 12), dotMat);
    const halo = track(new THREE.SphereGeometry(0.62, 16, 12), haloMat);
    group.add(dot, halo);

    let active = 0;
    let dotT = 0.125;

    return {
        group,
        span: TRACK_SPAN,
        // Ponto médio do arco i em coordenadas do mundo (para ancorar etiquetas)
        arcPoint(i, out) {
            const p = curve.getPointAt((i + 0.5) / SEGMENTS);
            out.set(p.x, 0.1, p.z);
            return group.localToWorld(out);
        },
        setActive(index) {
            active = index >= 0 ? Math.min(index, SEGMENTS - 1) : 0;
        },
        // t: segundos; amount: 0..1 (pose.circuit); dt: segundos
        update(t, amount, dt = 1 / 60) {
            group.visible = amount > 0.01;
            if (!group.visible) return;

            asphaltMat.opacity = amount * 0.95;
            finishMat.opacity = amount * 0.9;
            neon.forEach((m, i) => {
                m.opacity = amount * (i === active ? 1 : 0.25);
            });

            // O ponto vai para o meio do arco ativo e "respira" dentro dele
            const target = (active + 0.5) / SEGMENTS + Math.sin(t * 0.9) * 0.035;
            const k = 1 - Math.pow(1 - 0.06, dt * 60);
            // menor caminho em volta da volta fechada
            let d = target - dotT;
            if (d > 0.5) d -= 1;
            if (d < -0.5) d += 1;
            dotT = (dotT + d * k + 1) % 1;
            const p = curve.getPointAt(dotT);
            dot.position.set(p.x, 0.16, p.z);
            halo.position.copy(dot.position);
            const pulse = 1 + Math.sin(t * 4) * 0.12;
            halo.scale.setScalar(pulse);
            dotMat.opacity = amount;
            haloMat.color.setHex(COLORS[active]);
            haloMat.opacity = amount * 0.3;
        },
        dispose() {
            geometries.forEach((g) => g.dispose());
            materials.forEach((m) => m.dispose());
            asphaltMat.dispose();
        },
    };
}
