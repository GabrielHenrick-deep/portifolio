import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger.js';
import { pose, FRAMES_WIDE, FRAMES_NARROW } from './poses.js?v=20261205';

gsap.registerPlugin(ScrollTrigger);
// Barra de endereço do mobile redimensiona a janela o tempo todo: não recalcular triggers por isso
ScrollTrigger.config({ ignoreMobileResize: true });

const smooth = (t) => t * t * (3 - 2 * t);

/*
 * Coreografia por scroll. Cada transição (seção i-1 → i) tem um progresso 0..1
 * controlado por um ScrollTrigger com scrub; a pose final é recomposta a partir
 * desses progressos, em ordem. Assim o resultado não depende da ordem em que o
 * GSAP renderiza os tweens (reload no meio da página, rolar para trás, etc.).
 * matchMedia reverte e recria tudo ao cruzar o breakpoint.
 */
export function createChoreography({ reducedMotion = false, onUpdate = () => {} } = {}) {
    const mm = gsap.matchMedia();

    // O callback só roda se alguma condição casar: precisa declarar as duas faixas
    mm.add({ wide: '(min-width: 960px)', narrow: '(max-width: 959px)' }, (ctx) => {
        const frames = ctx.conditions.wide ? FRAMES_WIDE : FRAMES_NARROW;
        const keys = Object.keys(frames[0].pose);
        const steps = [];

        function compose() {
            for (const k of keys) pose[k] = frames[0].pose[k];
            for (const { v, target } of steps) {
                if (v.value <= 0) continue;
                const t = smooth(v.value);
                for (const k of keys) pose[k] += (target[k] - pose[k]) * t;
            }
            onUpdate();
        }

        for (let i = 1; i < frames.length; i++) {
            const el = document.querySelector(frames[i].at);
            if (!el) continue;

            const v = { value: 0 };
            steps.push({ v, target: frames[i].pose });
            gsap.to(v, {
                value: 1,
                ease: 'none',
                onUpdate: compose,
                scrollTrigger: {
                    trigger: el,
                    // clamp(): a última seção não alcança 'top 30%' se a página acabar antes
                    start: 'clamp(top 85%)',
                    end: 'clamp(top 30%)',
                    scrub: reducedMotion ? true : 0.8,
                },
            });
        }
        compose();
    });

    return {
        refresh: () => ScrollTrigger.refresh(),
        dispose() {
            mm.revert();
            ScrollTrigger.getAll().forEach((st) => st.kill());
        },
    };
}
