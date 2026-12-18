export const AJUSTES_AUDIO_POR_DEFECTO = Object.freeze({
    general: 0.8,
    musica: 0.6,
    efectos: 0.9,
    silenciado: false
});

export const CANALES_AUDIO = Object.freeze(['general', 'musica', 'efectos']);

export function limitarVolumen(valor, defecto = 1) {
    const base = Number.isFinite(defecto) ? Math.min(1, Math.max(0, defecto)) : 1;

    if (!Number.isFinite(valor)) {
        return base;
    }

    return Math.min(1, Math.max(0, valor));
}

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
