/**
 * Catálogo de arquetipos de tanques enemigos.
 *
 * Cada arquetipo combina estadísticas del tanque, del arma y de la IA para que
 * las oleadas tengan enemigos distintos sin duplicar lógica en el controlador.
 * No depende de Phaser ni del DOM: el controlador lee estos datos para crear la
 * entidad y la vista.
 */

export const TIPOS_ARQUETIPO = Object.freeze([
    'estandar',
    'artillero',
    'blindado',
    'francotirador',
    'jefe'
]);

/**
 * Perfil completo de un arquetipo.
 *
 * - vida / blindaje / velocidad / giroCasco: entidad Tanque.
 * - cadencia / danio / velocidadBala / disparos / dispersion: arma.
 * - escala / tinte / anchoBarra: representación visual.
 * - ia: parámetros del EnemigoIA.
 */
export const ARQUETIPOS_ENEMIGOS = Object.freeze({
    estandar: Object.freeze({
        vida: 75,
        blindaje: 0,
        velocidad: 1,
        giroCasco: 140,
        cadencia: 1.8,
        danio: 10,
        velocidadBala: 380,
        disparos: 1,
        dispersion: 0,
        escala: 2,
        tinte: null,
        anchoBarra: 40,
        ia: Object.freeze({
            radioDeteccion: 420,
            radioPerdida: 620,
            alcanceDisparo: 520,
            toleranciaDisparo: 8,
            distanciaPreferida: 220
        })
    }),
    artillero: Object.freeze({
        vida: 90,
        blindaje: 0,
        velocidad: 1.05,
        giroCasco: 150,
        cadencia: 1.7,
        danio: 9,
        velocidadBala: 400,
        disparos: 2,
        dispersion: 10,
        escala: 2,
        tinte: 0xffb347,
        anchoBarra: 44,
        ia: Object.freeze({
            radioDeteccion: 440,
            radioPerdida: 640,
            alcanceDisparo: 540,
            toleranciaDisparo: 7,
            distanciaPreferida: 240
        })
    }),
    blindado: Object.freeze({
        vida: 180,
        blindaje: 8,
        velocidad: 0.85,
        giroCasco: 110,
        cadencia: 2.1,
        danio: 12,
        velocidadBala: 360,
        disparos: 1,
        dispersion: 0,
        escala: 2.2,
        tinte: 0x9fb4c8,
        anchoBarra: 50,
        ia: Object.freeze({
            radioDeteccion: 380,
            radioPerdida: 600,
            alcanceDisparo: 460,
            toleranciaDisparo: 9,
            distanciaPreferida: 170
        })
    }),
    francotirador: Object.freeze({
        vida: 65,
        blindaje: 0,
        velocidad: 1.15,
        giroCasco: 160,
        cadencia: 2.2,
        danio: 18,
        velocidadBala: 620,
        disparos: 1,
        dispersion: 0,
        escala: 2,
        tinte: 0x7dff9a,
        anchoBarra: 40,
        ia: Object.freeze({
            radioDeteccion: 560,
            radioPerdida: 760,
            alcanceDisparo: 660,
            toleranciaDisparo: 5,
            distanciaPreferida: 330
        })
    }),
    jefe: Object.freeze({
        vida: 500,
        blindaje: 8,
        velocidad: 0.8,
        giroCasco: 100,
        cadencia: 1.1,
        danio: 12,
        velocidadBala: 420,
        disparos: 3,
        dispersion: 12,
        escala: 2.4,
        tinte: null,
        anchoBarra: 90,
        ia: Object.freeze({
            radioDeteccion: 600,
            radioPerdida: 900,
            alcanceDisparo: 560,
            toleranciaDisparo: 10,
            distanciaPreferida: 260
        })
    })
});

/** Composición de cada oleada: se recorre en ciclo por cada spawn. */
const PERFILES_OLEADA = Object.freeze({
    1: Object.freeze(['estandar']),
    2: Object.freeze(['estandar']),
    3: Object.freeze(['estandar', 'estandar', 'artillero']),
    4: Object.freeze(['estandar', 'artillero', 'blindado']),
    5: Object.freeze(['estandar', 'artillero', 'francotirador']),
    6: Object.freeze(['artillero', 'estandar', 'blindado', 'francotirador']),
    7: Object.freeze(['artillero', 'blindado', 'francotirador']),
    8: Object.freeze(['blindado', 'artillero', 'francotirador', 'artillero']),
    9: Object.freeze(['blindado', 'francotirador', 'blindado', 'artillero']),
    10: Object.freeze(['blindado', 'artillero', 'francotirador', 'estandar'])
});

/** Mezcla usada a partir de la oleada 11 (modo endless futuro). */
const PERFIL_VETERANO = Object.freeze(['blindado', 'artillero', 'francotirador']);

/**
 * @param {string} nombre
 * @returns {boolean}
 */
export function esArquetipoValido(nombre) {
    return typeof nombre === 'string' && TIPOS_ARQUETIPO.includes(nombre);
}

/**
 * Perfil de un arquetipo con fallback al estándar.
 * @param {string} nombre
 * @returns {object}
 */
export function obtenerArquetipo(nombre) {
    return esArquetipoValido(nombre)
        ? ARQUETIPOS_ENEMIGOS[nombre]
        : ARQUETIPOS_ENEMIGOS.estandar;
}

/**
 * Composición de una oleada. En la oleada final (jefe) el primer spawn es el
 * jefe y el resto son escoltas.
 * @param {number} oleada
 * @param {{esJefe?: boolean}} opciones
 * @returns {string[]}
 */
export function perfilOleada(oleada = 1, { esJefe = false } = {}) {
    const numero = Number.isFinite(oleada) ? Math.max(1, Math.floor(oleada)) : 1;
    const base = PERFILES_OLEADA[numero] ?? PERFIL_VETERANO;
    return esJefe ? ['jefe', ...base] : [...base];
}

/**
 * Arquetipo de un spawn concreto de la oleada.
 * @param {number} oleada
 * @param {number} indice posición dentro de la oleada (0-based)
 * @param {{esJefe?: boolean}} opciones
 * @returns {string}
 */
export function arquetipoParaOleada(oleada = 1, indice = 0, { esJefe = false } = {}) {
    const perfil = perfilOleada(oleada, { esJefe });
    const posicion = Number.isInteger(indice) && indice >= 0 ? indice : 0;
    return perfil[posicion % perfil.length];
}
