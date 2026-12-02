/*
 * Poses do carro por seção. Sem dependências: scene.js lê `pose` a cada frame e
 * choreography.js (GSAP) interpola este objeto conforme o scroll.
 *
 *  x        deslocamento horizontal (fração da meia-largura visível; + = direita)
 *  y        deslocamento vertical (unidades do mundo)
 *  scale    escala do carro
 *  yaw      giro do carro (rad)
 *  wobble   amplitude da oscilação de vitrine (0 = parado)
 *  opacity  opacidade do carro (fantasma atrás do texto)
 *  blueprint 0..1  >0.5 troca para wireframe
 *  dim      0..1   escurecimento do traçado de Interlagos ao fundo
 *  floor    0..1   chão reflexivo do estúdio
 *  focus    0..1   close-up técnico (dolly + FOV)
 *  annot    0..1   anotações 3D
 *  pit      0..1   marcações de pit lane
 *  rim      multiplicador de intensidade das rim lights
 *  pip      0..1   permite o mini-viewport (PiP) do terminal
 *  asphalt  0..1   opacidade do asfalto (no Hero fica quase transparente: o nome gigante aparece por baixo)
 */

const base = {
    x: 0.44, y: 0, scale: 1, yaw: -0.62, wobble: 1,
    opacity: 1, blueprint: 0, dim: 0, floor: 1,
    focus: 0, annot: 0, pit: 0, rim: 1, pip: 0, asphalt: 0.92,
};

const f = (over) => ({ ...base, ...over });

// Seletor da seção → pose ao chegar nela. O primeiro item é a pose inicial.
export const FRAMES_WIDE = [
    { at: '.hero', pose: f({ asphalt: 0.08 }) },
    { at: '#about', pose: f({ x: 0.85, y: -0.1, scale: 0.85, yaw: -1.15, wobble: 0, opacity: 0.3, blueprint: 1, dim: 0.45, floor: 0, rim: 0.5, pip: 1, asphalt: 0.5 }) },
    { at: '#experience', pose: f({ x: -0.72, y: -0.1, scale: 0.8, yaw: -0.95, wobble: 0, opacity: 0.24, blueprint: 1, dim: 0.55, floor: 0, rim: 0.4, asphalt: 0.6 }) },
    // Skills: um passo por categoria (marcadores .skills-steps i). Carro à direita, texto à esquerda
    { at: '[data-skill-step="0"]', pose: f({ x: 0.6, y: 0.6, yaw: -2.7, wobble: 0, opacity: 0.88, dim: 0.55, floor: 0, focus: 1, annot: 1, rim: 0.9, asphalt: 0.5 }) },
    { at: '[data-skill-step="1"]', pose: f({ x: 0.92, scale: 0.85, y: 0.6, yaw: -0.55, wobble: 0, opacity: 0.88, dim: 0.55, floor: 0, focus: 1, annot: 1, rim: 0.9, asphalt: 0.5 }) },
    { at: '[data-skill-step="2"]', pose: f({ x: 0.72, y: 0.6, yaw: -1.3, wobble: 0, opacity: 0.88, dim: 0.55, floor: 0, focus: 1, annot: 1, rim: 0.9, asphalt: 0.5 }) },
    { at: '[data-skill-step="3"]', pose: f({ x: 0.6, y: 0.6, yaw: -2.95, wobble: 0, opacity: 0.88, dim: 0.55, floor: 0, focus: 1, annot: 1, rim: 0.9, asphalt: 0.5 }) },
    { at: '#projects', pose: f({ x: 0.78, y: -0.2, scale: 0.6, yaw: -1.5, wobble: 0, opacity: 0.16, blueprint: 1, dim: 0.75, floor: 0, rim: 0.3 }) },
    { at: '#contact', pose: f({ x: 0.6, y: -0.35, scale: 0.85, yaw: -0.55, wobble: 0.4, opacity: 0.95, dim: 0.82, floor: 1, pit: 1, rim: 1.1 }) },
];

// Mobile/tablet: sem close-up nem anotações; carro discreto e baixo contraste
const base2 = { ...base, x: 0.3 };
const g = (over) => ({ ...base2, ...over });

export const FRAMES_NARROW = [
    { at: '.hero', pose: g({ asphalt: 0.08 }) },
    { at: '#about', pose: g({ x: 0, scale: 0.8, yaw: -1.15, wobble: 0, opacity: 0.22, blueprint: 1, dim: 0.5, floor: 0, rim: 0.4, pip: 1 }) },
    { at: '#experience', pose: g({ x: 0, scale: 0.8, yaw: -0.95, wobble: 0, opacity: 0.16, blueprint: 1, dim: 0.6, floor: 0, rim: 0.3 }) },
    { at: '#skills', pose: g({ x: 0, scale: 0.8, yaw: -2.2, wobble: 0, opacity: 0.16, blueprint: 1, dim: 0.65, floor: 0, rim: 0.3 }) },
    { at: '#projects', pose: g({ x: 0, scale: 0.7, yaw: -1.5, wobble: 0, opacity: 0.14, blueprint: 1, dim: 0.75, floor: 0, rim: 0.3 }) },
    { at: '#contact', pose: g({ x: 0, y: -0.2, scale: 0.8, yaw: -0.55, wobble: 0.3, opacity: 0.5, dim: 0.8, floor: 0, pit: 1, rim: 0.9 }) },
];

// Objeto vivo, mutado pelo GSAP; começa na pose do Hero (desktop)
export const pose = { ...FRAMES_WIDE[0].pose };
