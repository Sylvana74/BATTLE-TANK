export const TAMANO_MINIMAPA_ESCRITORIO = 108;
export const TAMANO_MINIMAPA_COMPACTO = 74;
export const ANCHO_MAXIMO_HUD_COMPACTO = 900;
export const ALTO_MAXIMO_LANDSCAPE = 520;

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

export function tamanoMinimapa(ancho, alto) {
    return esDisposicionCompacta(ancho, alto)
        ? TAMANO_MINIMAPA_COMPACTO
        : TAMANO_MINIMAPA_ESCRITORIO;
}
