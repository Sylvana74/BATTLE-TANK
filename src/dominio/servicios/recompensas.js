/** Balas que recupera el tanque aliado por cada baja de enemigo. */
export const BALAS_POR_BAJA = 4;

/**
 * Servicio de dominio: recompensa de balas por cada baja de enemigo.
 *
 * El premio es para el tanque cuyo id coincida con el dueño de la bala (o de
 * la explosión que provocó la muerte). Si el dueño es el propio enemigo o no
 * existe, no se recarga nada. No depende de Phaser ni del DOM.
 *
 * @param {string|null} duenoId id del tanque dueño del daño
 * @param {Array<{id: string, arma: {recargar: Function}}>} tanques
 * @returns {number} balas efectivamente recuperadas
 */
export function recompensarBaja(duenoId, tanques) {
    if (typeof duenoId !== 'string' || !duenoId || !Array.isArray(tanques)) {
        return 0;
    }

    const tanque = tanques.find((candidato) => candidato && candidato.id === duenoId);
    if (!tanque || !tanque.arma || typeof tanque.arma.recargar !== 'function') {
        return 0;
    }

    return tanque.arma.recargar(BALAS_POR_BAJA);
}
