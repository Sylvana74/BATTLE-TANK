/**
 * Serialización del snapshot de partida.
 *
 * Los nombres de los campos deben coincidir con lo que entiende
 * `Tanque.sincronizar` (`x`, `y`, `anguloCasco`, `anguloTorreta`,
 * `vidaActual`). Tenerlo en un módulo aparte permite testear el ida y vuelta y
 * evita que el emisor y el receptor se desalineen.
 */

import { redondear } from './protocoloRed.js';

/**
 * @param {import('../../dominio/entidades/tanque.js').Tanque} tanque
 * @returns {object}
 */
export function snapshotJugador(tanque) {
    return {
        x: redondear(tanque.x),
        y: redondear(tanque.y),
        anguloCasco: redondear(tanque.anguloCasco),
        anguloTorreta: redondear(tanque.anguloTorreta),
        vidaActual: redondear(tanque.vidaActual),
        municion: tanque.arma.municionActual,
        recargando: tanque.arma.recargando,
        recargaManual: redondear(tanque.arma.segundosRecargaManual, 2),
        visible: !tanque.estaDestruido
    };
}

/**
 * @param {{tanque: import('../../dominio/entidades/tanque.js').Tanque, arquetipo?: string}} item
 * @returns {object}
 */
export function snapshotEnemigo(item) {
    const { tanque } = item;

    return {
        tipo: item.arquetipo,
        x: redondear(tanque.x),
        y: redondear(tanque.y),
        anguloCasco: redondear(tanque.anguloCasco),
        anguloTorreta: redondear(tanque.anguloTorreta),
        vidaActual: redondear(tanque.vidaActual),
        max: redondear(tanque.vidaMaxima)
    };
}
