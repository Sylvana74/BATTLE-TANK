/**
 * Servicio de dominio: reconciliación del tanque local en red.
 *
 * El invitado predice su movimiento con la misma física del tanque, pero el
 * anfitrión es la autoridad. Estas funciones puras deciden cuánto corregir la
 * posición predicha hacia la autorizada y cuándo conviene saltar directo
 * (respawn, teletransporte, error grosero).
 *
 * No dependen de Phaser ni del DOM.
 */

/** Fracción del error que se corrige por snapshot en condiciones normales. */
export const FACTOR_CORRECCION_RED = 0.2;

/** Error en píxeles a partir del cual se acepta el salto directo. */
export const UMBRAL_SALTO_RED = 160;

/**
 * Factor de suavizado exponencial independiente de los FPS.
 * @param {number} dt segundos
 * @param {{velocidad?: number}} opciones
 * @returns {number} 0..1
 */
export function factorSuavizado(dt, { velocidad = 14 } = {}) {
    const paso = Number.isFinite(dt) && dt > 0 ? Math.min(dt, 0.1) : 0;
    const rapidez = Number.isFinite(velocidad) && velocidad > 0 ? velocidad : 14;
    return 1 - Math.exp(-rapidez * paso);
}

function puntoValido(punto) {
    return Boolean(punto) && Number.isFinite(punto.x) && Number.isFinite(punto.y);
}

/**
 * Calcula la posición corregida del tanque predicho.
 *
 * Si el error supera el umbral devuelve la posición autorizada con
 * `salto: true` (el llamador debe reposicionar y frenar). Si no, acerca la
 * posición predicha una fracción del error.
 *
 * @param {{x: number, y: number}} actual
 * @param {{x: number, y: number}} autorizado
 * @param {{factor?: number, umbral?: number}} opciones
 * @returns {{x: number, y: number, salto: boolean, error: number}}
 */
export function calcularCorreccion(actual, autorizado, {
    factor = FACTOR_CORRECCION_RED,
    umbral = UMBRAL_SALTO_RED
} = {}) {
    const base = puntoValido(actual) ? actual : { x: 0, y: 0 };

    if (!puntoValido(autorizado)) {
        return { x: base.x, y: base.y, salto: false, error: 0 };
    }

    const dx = autorizado.x - base.x;
    const dy = autorizado.y - base.y;
    const error = Math.hypot(dx, dy);
    const fraccion = Number.isFinite(factor) ? Math.min(1, Math.max(0, factor)) : FACTOR_CORRECCION_RED;
    const limite = Number.isFinite(umbral) && umbral > 0 ? umbral : UMBRAL_SALTO_RED;

    if (error > limite) {
        return { x: autorizado.x, y: autorizado.y, salto: true, error };
    }

    return {
        x: base.x + dx * fraccion,
        y: base.y + dy * fraccion,
        salto: false,
        error
    };
}
