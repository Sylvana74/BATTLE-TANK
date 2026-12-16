/**
 * Ajustes de audio del juego.
 *
 * Módulo puro (sin DOM ni Phaser) para poder validar y probar los valores:
 * volumen general, música y efectos, más el silencio global.
 */

export const AJUSTES_AUDIO_POR_DEFECTO = Object.freeze({
    general: 0.8,
    musica: 0.6,
    efectos: 0.9,
    silenciado: false
});

/** Canales de volumen que se pueden modificar por separado. */
export const CANALES_AUDIO = Object.freeze(['general', 'musica', 'efectos']);

/**
 * Normaliza un volumen al rango [0, 1].
 * @param {number} valor
 * @param {number} defecto valor a usar si `valor` no es un número
 * @returns {number}
 */
export function limitarVolumen(valor, defecto = 1) {
    const base = Number.isFinite(defecto) ? Math.min(1, Math.max(0, defecto)) : 1;

    if (!Number.isFinite(valor)) {
        return base;
    }

    return Math.min(1, Math.max(0, valor));
}

/**
 * Completa y valida un conjunto de ajustes (por ejemplo, leído de
 * localStorage).
 * @param {object} parcial
 * @returns {{general: number, musica: number, efectos: number, silenciado: boolean}}
 */
export function normalizarAjustes(parcial = {}) {
    const datos = parcial && typeof parcial === 'object' ? parcial : {};

    return {
        general: limitarVolumen(datos.general, AJUSTES_AUDIO_POR_DEFECTO.general),
        musica: limitarVolumen(datos.musica, AJUSTES_AUDIO_POR_DEFECTO.musica),
        efectos: limitarVolumen(datos.efectos, AJUSTES_AUDIO_POR_DEFECTO.efectos),
        silenciado: datos.silenciado === undefined
            ? AJUSTES_AUDIO_POR_DEFECTO.silenciado
            : Boolean(datos.silenciado)
    };
}
