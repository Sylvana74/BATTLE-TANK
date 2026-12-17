/**
 * Reglas de cámara de la partida.
 *
 * En co-op local los dos tanques comparten una pantalla física, así que la
 * cámara encuadra el punto medio y se aleja. En online cada cliente tiene su
 * propia pantalla: la cámara debe seguir solo al tanque local.
 */

/** Zoom cuando la cámara encuadra a dos jugadores en la misma pantalla. */
export const ZOOM_CAMARA_COMPARTIDA = 0.8;

/**
 * @param {{hayJugador2?: boolean, rolRed?: string|null}} opciones
 * @returns {boolean} true si corresponde la cámara compartida de co-op local
 */
export function usarCamaraCompartida({ hayJugador2 = false, rolRed = null } = {}) {
    return Boolean(hayJugador2) && !rolRed;
}
