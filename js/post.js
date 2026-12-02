import * as THREE from 'three';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';

/*
 * Pós-processamento leve e sob demanda (só no tier alto de qualidade, desktop).
 *
 * Em vez de um EffectComposer genérico, o pipeline casa com a cena em duas camadas:
 *   rtTrack  traçado de Interlagos + escurecimento      (half-float, MSAA 2)
 *   rtCar    carro, HDR em half-float                    (MSAA) -> Bloom só aqui ("luzes do carro")
 *   composite  tone mapping ACES só no carro (como antes), desfoque de profundidade no fundo
 *              (close-up das Skills), aberração cromática (velocidade do scroll), vinheta e
 *              codificação sRGB com alfa pré-multiplicado (canvas transparente).
 *
 * Tone mapping só no carro mantém o visual do render direto: o traçado nunca foi tonemapped.
 * Quando desativado, os render targets são liberados (memória de GPU) e o scene.js volta
 * ao render direto.
 */

const COMPOSITE = {
    uniforms: {
        tTrack: { value: null },
        tCar: { value: null },
        uTexel: { value: new THREE.Vector2(1, 1) },
        uExposure: { value: 1 },
        uBlur: { value: 0 },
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
        uniform sampler2D tTrack;
        uniform sampler2D tCar;
        uniform vec2 uTexel;
        uniform float uExposure;
        uniform float uBlur;
        uniform float uCA;
        uniform float uVignette;
        varying vec2 vUv;

        // ACES filmic (mesmo curva do three.js) para o carro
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

        // Desfoque de profundidade: o traçado (fundo) sai de foco no close-up
        vec4 track(vec2 uv) {
            if (uBlur < 0.01) return texture2D(tTrack, uv);
            vec4 sum = texture2D(tTrack, uv);
            float total = 1.0;
            for (int i = 0; i < 12; i++) {
                float fi = float(i) + 1.0;
                float r = sqrt(fi / 12.0) * uBlur;
                float a = fi * 2.399963; // ângulo áureo: amostras bem distribuídas
                vec2 o = vec2(cos(a), sin(a)) * r * uTexel * 6.0;
                float w = 1.0 - r / (uBlur + 0.001) * 0.5;
                sum += texture2D(tTrack, uv + o) * w;
                total += w;
            }
            return sum / total;
        }

        // Camadas combinadas, tudo pré-multiplicado e linear
        vec4 layers(vec2 uv) {
            vec4 t = track(uv);
            vec4 c = texture2D(tCar, uv);
            // brilho (bloom) soma cor sem somar alfa: trata como emissivo
            float a = clamp(max(c.a, max(c.r, max(c.g, c.b))), 0.0, 1.0);
            vec3 carRgb = aces(c.rgb);
            return vec4(carRgb + t.rgb * (1.0 - a), a + t.a * (1.0 - a));
        }

        void main() {
            vec4 col;
            if (uCA > 0.0002) {
                vec2 d = (vUv - 0.5);
                vec2 o = d * uCA * 2.0;
                col = layers(vUv);
                col.r = layers(vUv + o).r;
                col.b = layers(vUv - o).b;
            } else {
                col = layers(vUv);
            }

            // Vinheta: escurece as bordas (e dá alfa preto para valer sobre o fundo da página)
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
    let rtTrack = null;
    let rtCar = null;
    let bloom = null;
    let quad = null;
    let material = null;
    const size = new THREE.Vector2();

    const params = { bloom: 0.35, radius: 0.55, threshold: 0.85 };

    function build() {
        renderer.getDrawingBufferSize(size);
        // half-float: RGBA8 linear quantiza o fundo (#0a0b0d) e levanta os pretos; MSAA 2 segura a memória
        rtTrack = new THREE.WebGLRenderTarget(size.x, size.y, { samples: 2, type: THREE.HalfFloatType, depthBuffer: true });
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
        material.uniforms.uTexel.value.set(1 / size.x, 1 / size.y);
        quad = new FullScreenQuad(material);
    }

    function free() {
        rtTrack?.dispose();
        rtCar?.dispose();
        bloom?.dispose();
        material?.dispose();
        quad?.dispose();
        rtTrack = rtCar = bloom = material = quad = null;
    }

    return {
        get active() {
            return rtTrack !== null;
        },

        // Liga/desliga: desligar libera todos os render targets
        setEnabled(on) {
            if (on && !rtTrack) build();
            else if (!on && rtTrack) free();
        },

        // Chamar depois de renderer.setPixelRatio/setSize (tamanho do drawing buffer)
        resize() {
            if (!rtTrack) return;
            renderer.getDrawingBufferSize(size);
            rtTrack.setSize(size.x, size.y);
            rtCar.setSize(size.x, size.y);
            bloom.setSize(size.x, size.y);
            material.uniforms.uTexel.value.set(1 / size.x, 1 / size.y);
        },

        // layers: { track(), car() } desenham cada camada no render target atual
        // fx: { blur (0..1), ca (0..~0.004), vignette (0..1), dt }
        render({ track, car }, fx) {
            const u = material.uniforms;
            u.uExposure.value = renderer.toneMappingExposure;
            u.uBlur.value = fx.blur;
            u.uCA.value = fx.ca;
            u.uVignette.value = fx.vignette;

            renderer.setRenderTarget(rtTrack);
            renderer.clear();
            track();

            renderer.setRenderTarget(rtCar);
            renderer.clear();
            car();
            bloom.render(renderer, null, rtCar, fx.dt, false);

            u.tTrack.value = rtTrack.texture;
            u.tCar.value = rtCar.texture;
            renderer.setRenderTarget(null);
            renderer.clear();
            quad.render(renderer);
        },

        dispose: free,
    };
}
