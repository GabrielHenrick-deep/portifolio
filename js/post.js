import * as THREE from 'three';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';

/*
 * Pós-processamento leve e sob demanda (só no tier alto de qualidade, desktop).
 *
 * O carro é desenhado num render target HDR (half-float, MSAA) e passa por:
 *   Bloom (só nas luzes do carro) -> tone mapping ACES -> aberração cromática leve
 *   (velocidade do scroll) -> vinheta -> sRGB com alfa pré-multiplicado (canvas transparente).
 * Desligado, os render targets são liberados e o scene.js volta ao render direto.
 */

const COMPOSITE = {
    uniforms: {
        tCar: { value: null },
        uExposure: { value: 1 },
        uCA: { value: 0 },
        uVignette: { value: 0.3 },
    },
    vertexShader: /* glsl */`
        varying vec2 vUv;
        void main() {
            vUv = uv;
            gl_Position = vec4(position.xy, 0.0, 1.0);
        }
    `,
    fragmentShader: /* glsl */`
        uniform sampler2D tCar;
        uniform float uExposure;
        uniform float uCA;
        uniform float uVignette;
        varying vec2 vUv;

        // ACES filmic (mesma curva do three.js)
        vec3 rrtAndOdtFit(vec3 v) {
            vec3 a = v * (v + 0.0245786) - 0.000090537;
            vec3 b = v * (0.983729 * v + 0.4329510) + 0.238081;
            return a / b;
        }
        vec3 aces(vec3 color) {
            const mat3 inMat = mat3(
                vec3(0.59719, 0.07600, 0.02840),
                vec3(0.35458, 0.90834, 0.13383),
                vec3(0.04823, 0.01566, 0.83777));
            const mat3 outMat = mat3(
                vec3(1.60475, -0.10208, -0.00327),
                vec3(-0.53108, 1.10813, -0.07276),
                vec3(-0.07367, -0.00605, 1.07602));
            color *= uExposure / 0.6;
            color = inMat * color;
            color = rrtAndOdtFit(color);
            color = outMat * color;
            return clamp(color, 0.0, 1.0);
        }

        vec3 srgb(vec3 c) {
            c = max(c, 0.0);
            return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c));
        }

        // Carro (pré-multiplicado, linear). O brilho do bloom soma cor sem alfa: vira emissivo
        vec4 layer(vec2 uv) {
            vec4 c = texture2D(tCar, uv);
            float a = clamp(max(c.a, max(c.r, max(c.g, c.b))), 0.0, 1.0);
            return vec4(aces(c.rgb), a);
        }

        void main() {
            vec4 col;
            if (uCA > 0.0002) {
                vec2 o = (vUv - 0.5) * uCA * 2.0;
                col = layer(vUv);
                col.r = layer(vUv + o).r;
                col.b = layer(vUv - o).b;
            } else {
                col = layer(vUv);
            }

            // Vinheta: escurece as bordas (alfa preto vale sobre o fundo da página)
            float vd = length((vUv - 0.5) * vec2(1.0, 0.9));
            float vig = 1.0 - uVignette * smoothstep(0.38, 0.85, vd);
            col.rgb *= vig;
            col.a = max(col.a, 1.0 - vig);

            // sRGB: codifica o valor "reto" e re-multiplica o alfa (canvas pré-multiplicado)
            vec3 straight = col.a > 0.0005 ? col.rgb / col.a : vec3(0.0);
            gl_FragColor = vec4(srgb(min(straight, vec3(1.0))) * col.a, col.a);
        }
    `,
};

export function createPost(renderer) {
    let rtCar = null;
    let bloom = null;
    let quad = null;
    let material = null;
    const size = new THREE.Vector2();

    const params = { bloom: 0.35, radius: 0.55, threshold: 0.85 };

    function build() {
        renderer.getDrawingBufferSize(size);
        rtCar = new THREE.WebGLRenderTarget(size.x, size.y, { samples: 4, type: THREE.HalfFloatType, depthBuffer: true });
        bloom = new UnrealBloomPass(new THREE.Vector2(size.x, size.y), params.bloom, params.radius, params.threshold);
        // O desfoque do UnrealBloomPass escreve alfa = 1: somar isso no alfa do carro cobriria a
        // página inteira de preto. Aqui o brilho entra só na cor (alfa do destino preservado).
        const bm = bloom.blendMaterial;
        bm.blending = THREE.CustomBlending;
        bm.blendEquation = THREE.AddEquation;
        bm.blendSrc = THREE.OneFactor;
        bm.blendDst = THREE.OneFactor;
        bm.blendEquationAlpha = THREE.AddEquation;
        bm.blendSrcAlpha = THREE.ZeroFactor;
        bm.blendDstAlpha = THREE.OneFactor;
        material = new THREE.ShaderMaterial({
            uniforms: THREE.UniformsUtils.clone(COMPOSITE.uniforms),
            vertexShader: COMPOSITE.vertexShader,
            fragmentShader: COMPOSITE.fragmentShader,
            depthTest: false,
            depthWrite: false,
            transparent: false,
            blending: THREE.NoBlending,
        });
        quad = new FullScreenQuad(material);
    }

    function free() {
        rtCar?.dispose();
        bloom?.dispose();
        material?.dispose();
        quad?.dispose();
        rtCar = bloom = material = quad = null;
    }

    return {
        get active() {
            return rtCar !== null;
        },

        // Liga/desliga: desligar libera todos os render targets
        setEnabled(on) {
            if (on && !rtCar) build();
            else if (!on && rtCar) free();
        },

        // Chamar depois de renderer.setPixelRatio/setSize (tamanho do drawing buffer)
        resize() {
            if (!rtCar) return;
            renderer.getDrawingBufferSize(size);
            rtCar.setSize(size.x, size.y);
            bloom.setSize(size.x, size.y);
        },

        // drawCar() desenha o carro no render target atual
        // fx: { ca (0..~0.004), vignette (0..1), dt }
        render(drawCar, fx) {
            const u = material.uniforms;
            u.uExposure.value = renderer.toneMappingExposure;
            u.uCA.value = fx.ca;
            u.uVignette.value = fx.vignette;

            renderer.setRenderTarget(rtCar);
            renderer.clear();
            drawCar();
            bloom.render(renderer, null, rtCar, fx.dt, false);

            u.tCar.value = rtCar.texture;
            renderer.setRenderTarget(null);
            renderer.clear();
            quad.render(renderer);
        },

        dispose: free,
    };
}
