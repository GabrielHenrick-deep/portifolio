/*
 * Governor de qualidade: mede o tempo de frame (EMA) e ajusta o pixelRatio e os
 * reflexos para segurar ~50+ FPS. Também expõe um modo manual (Fase 3: botão no HUD).
 *
 * Tiers: 2 = alto (reflexo + DPR cheio), 1 = médio (reflexo, DPR reduzido),
 *        0 = baixo (sem reflexo, DPR mínimo).
 */

const DPR_RANGE = {
    2: (max) => max,
    1: (max) => Math.max(1, max * 0.75),
    0: () => 1,
};

export function createQualityGovernor({ maxDpr, startTier, onChange }) {
    let tier = startTier;
    let locked = false; // true = respeita o tier manual e para de auto-ajustar
    let ema = 16.7;
    let slowMs = 0;
    let fastMs = 0;
    let cooldown = 120; // frames de carência após cada mudança (shaders/targets reaquecendo)

    const apply = () => onChange({ tier, dpr: DPR_RANGE[tier](maxDpr), reflections: tier >= 1 });

    return {
        get tier() {
            return tier;
        },
        get fps() {
            return 1000 / ema;
        },
        init: apply,
        // frameMs = duração real do frame anterior em ms
        tick(frameMs) {
            // Ignora saltos (aba em segundo plano, resize, compilação de shader)
            if (frameMs > 250) return;
            ema += (frameMs - ema) * 0.08;
            if (locked) return;
            if (cooldown > 0) {
                cooldown--;
                return;
            }

            if (ema > 21) {
                slowMs += frameMs;
                fastMs = 0;
            } else if (ema < 14) {
                fastMs += frameMs;
                slowMs = 0;
            } else {
                slowMs = fastMs = 0;
            }

            // Cai rápido (1 s lento), sobe devagar (6 s folgado)
            if (slowMs > 1000 && tier > 0) {
                tier--;
                slowMs = 0;
                cooldown = 120;
                apply();
            } else if (fastMs > 6000 && tier < startTier) {
                tier++;
                fastMs = 0;
                cooldown = 120;
                apply();
            }
        },
        // tier: 0..2 ou null para voltar ao automático
        setTier(next) {
            if (next === null || next === undefined) {
                locked = false;
                return;
            }
            locked = true;
            tier = Math.max(0, Math.min(2, next));
            apply();
        },
    };
}
