export const BALAS_POR_BAJA = 4;

export function recompensarBaja(duenoId, tanques, balas = BALAS_POR_BAJA) {
    if (typeof duenoId !== 'string' || !duenoId || !Array.isArray(tanques)) {
        return 0;
    }

    const tanque = tanques.find((candidato) => candidato && candidato.id === duenoId);
    if (!tanque || !tanque.arma || typeof tanque.arma.recargar !== 'function') {
        return 0;
    }

    return tanque.arma.recargar(Number.isFinite(balas) && balas > 0 ? balas : BALAS_POR_BAJA);
}
