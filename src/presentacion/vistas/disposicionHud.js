/**
 * Reglas compartidas de disposición del HUD.
 *
 * No depende del DOM ni de Phaser: la escena y las pruebas usan los mismos
 * umbrales para decidir cuándo el HUD y el radar se muestran en formato
 * compacto (móvil vertical o apaisado de poca altura).
 */
export const TAMANO_MINIMAPA_ESCRITORIO = 108;
export const TAMANO_MINIMAPA_COMPACTO = 74;
export const ANCHO_MAXIMO_HUD_COMPACTO = 900;
export const ALTO_MAXIMO_LANDSCAPE = 520;

/**
 * @param {number} ancho
 * @param {number} alto
 * @returns {boolean}
 */
export function esDisposicionCompacta(ancho, alto) {
    const anchoNumero = Number(ancho);
    const altoNumero = Number(alto);

    if (
        !Number.isFinite(anchoNumero) ||
        !Number.isFinite(altoNumero) ||
        anchoNumero <= 0 ||
        altoNumero <= 0
    ) {
        return false;
    }

    return anchoNumero <= ANCHO_MAXIMO_HUD_COMPACTO ||
        (anchoNumero > altoNumero && altoNumero <= ALTO_MAXIMO_LANDSCAPE);
}

/**
 * @param {number} ancho
 * @param {number} alto
 * @returns {number}
 */
export function tamanoMinimapa(ancho, alto) {
    return esDisposicionCompacta(ancho, alto)
        ? TAMANO_MINIMAPA_COMPACTO
        : TAMANO_MINIMAPA_ESCRITORIO;
}
