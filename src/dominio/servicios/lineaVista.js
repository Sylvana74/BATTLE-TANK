/**
 * Servicio de dominio: línea de vista sobre muros circulares.
 *
 * La IA necesita saber si un muro se interpone entre el tanque y el jugador
 * antes de disparar o decidir un flanqueo. Todas las funciones son puras y no
 * dependen de Phaser ni del DOM.
 */

/**
 * Distancia mínima entre un punto y un segmento.
 * @param {number} px
 * @param {number} py
 * @param {number} x1
 * @param {number} y1
 * @param {number} x2
 * @param {number} y2
 * @returns {number}
 */
export function distanciaPuntoSegmento(px, py, x1, y1, x2, y2) {
    if (![px, py, x1, y1, x2, y2].every(Number.isFinite)) {
        return Infinity;
    }

    const dx = x2 - x1;
    const dy = y2 - y1;
    const largo2 = dx * dx + dy * dy;

    let t = 0;
    if (largo2 > 0) {
        t = ((px - x1) * dx + (py - y1) * dy) / largo2;
        t = Math.max(0, Math.min(1, t));
    }

    return Math.hypot(px - (x1 + dx * t), py - (y1 + dy * t));
}

/**
 * Proyección (0..1) del centro del muro sobre el segmento, para ordenar los
 * muros que se cruzan de cerca a lejos.
 * @param {{x: number, y: number}} muro
 * @param {number} x1
 * @param {number} y1
 * @param {number} x2
 * @param {number} y2
 * @returns {number}
 */
function proyeccionEnSegmento(muro, x1, y1, x2, y2) {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const largo2 = dx * dx + dy * dy;
    if (largo2 === 0) {
        return 0;
    }
    const t = ((muro.x - x1) * dx + (muro.y - y1) * dy) / largo2;
    return Math.max(0, Math.min(1, t));
}

/**
 * Indica si un muro tapa el segmento.
 * @param {{x: number, y: number, radio: number, activo?: boolean}} muro
 * @param {number} x1
 * @param {number} y1
 * @param {number} x2
 * @param {number} y2
 * @returns {boolean}
 */
export function muroBloqueaSegmento(muro, x1, y1, x2, y2) {
    if (
        !muro ||
        muro.activo === false ||
        !Number.isFinite(muro.x) ||
        !Number.isFinite(muro.y) ||
        !Number.isFinite(muro.radio) ||
        muro.radio <= 0
    ) {
        return false;
    }

    return distanciaPuntoSegmento(muro.x, muro.y, x1, y1, x2, y2) < muro.radio;
}

/**
 * Muros activos que se cruzan con el segmento, ordenados del más cercano al
 * origen al más lejano.
 * @param {number} x1
 * @param {number} y1
 * @param {number} x2
 * @param {number} y2
 * @param {Array<object>} muros
 * @returns {Array<object>}
 */
export function murosEnSegmento(x1, y1, x2, y2, muros = []) {
    if (!Array.isArray(muros) || ![x1, y1, x2, y2].every(Number.isFinite)) {
        return [];
    }

    return muros
        .filter((muro) => muroBloqueaSegmento(muro, x1, y1, x2, y2))
        .map((muro) => ({
            muro,
            t: proyeccionEnSegmento(muro, x1, y1, x2, y2)
        }))
        .sort((a, b) => a.t - b.t)
        .map((item) => item.muro);
}

/**
 * Indica si hay camino libre entre dos puntos.
 * @param {number} x1
 * @param {number} y1
 * @param {number} x2
 * @param {number} y2
 * @param {Array<object>} muros
 * @returns {boolean}
 */
export function hayLineaDeVista(x1, y1, x2, y2, muros = []) {
    return murosEnSegmento(x1, y1, x2, y2, muros).length === 0;
}
