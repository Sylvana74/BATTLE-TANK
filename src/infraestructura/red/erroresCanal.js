export const TIEMPOS_CANAL = Object.freeze({
    esperaConexion: 20000,
    esperaReintento: 8000,
    pausaReintento: 2000,
    latido: 2000,
    silencioMaximo: 20000,
    limiteReconexion: 30000
});

export const ERRORES_CANAL = Object.freeze({
    SIN_P2P: 'sin-p2p',
    CODIGO_OCUPADO: 'codigo-ocupado',
    SALA_INEXISTENTE: 'sala-inexistente',
    SALA_LLENA: 'sala-llena',
    SIN_SERVIDOR: 'sin-servidor',
    SIN_RUTA: 'sin-ruta'
});

export function errorCanal(tipo) {
    const error = new Error(tipo);
    error.tipo = tipo;
    return error;
}
