export const TIPOS_MURO = Object.freeze({
    madera: Object.freeze({
        textura: 'cajaMadera',
        radio: 30,
        vidaMaxima: 75,
        escala: 2,
        profundidad: 5
    }),
    metal: Object.freeze({
        textura: 'cajaMetal',
        radio: 30,
        vidaMaxima: 150,
        escala: 2,
        profundidad: 5
    }),
    barril: Object.freeze({
        textura: 'barrilVerde',
        radio: 24,
        vidaMaxima: 50,
        escala: 2,
        profundidad: 5,
        explosion: Object.freeze({
            efecto: 'humo',
            radio: 0,
            danioMaximo: 0
        })
    }),
    barrilRojo: Object.freeze({
        textura: 'barrilRojo',
        radio: 24,
        vidaMaxima: 50,
        escala: 2,
        profundidad: 5,
        explosion: Object.freeze({
            efecto: 'fuego',
            radio: 150,
            danioMaximo: 45
        })
    }),
    barrilOxido: Object.freeze({
        textura: 'barrilOxido',
        radio: 24,
        vidaMaxima: 60,
        escala: 2,
        profundidad: 5
    }),
    cerco: Object.freeze({
        textura: 'cercoRojo',
        radio: 28,
        vidaMaxima: 40,
        escala: 2,
        profundidad: 5
    }),
    cercoAmarillo: Object.freeze({
        textura: 'cercoAmarillo',
        radio: 28,
        vidaMaxima: 40,
        escala: 2,
        profundidad: 5
    }),
    barricadaMadera: Object.freeze({
        textura: 'barricadaMadera',
        radio: 30,
        vidaMaxima: 60,
        escala: 2,
        profundidad: 5
    }),
    barricadaMetal: Object.freeze({
        textura: 'barricadaMetal',
        radio: 30,
        vidaMaxima: 160,
        escala: 2,
        profundidad: 5
    }),
    sacos: Object.freeze({
        textura: 'sacosArena',
        radio: 28,
        vidaMaxima: 100,
        escala: 2,
        profundidad: 5
    }),
    edificio: Object.freeze({
        textura: 'ciudad',
        radio: 32,
        vidaMaxima: 1,
        escala: 4,
        destruible: false,
        profundidad: 5
    }),
    arbol: Object.freeze({
        textura: 'arbolGrande',
        radio: 26,
        vidaMaxima: 1,
        escala: 2,
        destruible: false,

        profundidad: 12
    }),
    arbolSeco: Object.freeze({
        textura: 'arbolGrandeSeco',
        radio: 26,
        vidaMaxima: 1,
        escala: 2,
        destruible: false,
        profundidad: 12
    })
});

export const POWER_UPS_VISUALES = Object.freeze({
    vida: Object.freeze({ color: 0xff5252, simbolo: '♥' }),
    velocidad: Object.freeze({ color: 0x5ad46a, simbolo: '⚡' }),
    triple: Object.freeze({ color: 0x46c8ff, simbolo: '✦' }),
    escudo: Object.freeze({ color: 0xffb347, simbolo: '⛨' })
});
