export function calcularVolumenEspacial(distancia, {
    volumenBase = 1,
    distanciaMaxima = 720
} = {}) {
    const base = Number.isFinite(volumenBase) && volumenBase > 0 ? volumenBase : 0;
    const maxima = Number.isFinite(distanciaMaxima) && distanciaMaxima > 0
        ? distanciaMaxima
        : 720;

    if (base === 0) {
        return 0;
    }

    if (!Number.isFinite(distancia) || distancia < 0) {
        return base;
    }

    if (distancia >= maxima) {
        return 0;
    }

    const atenuacion = 1 - distancia / maxima;
    return base * atenuacion * atenuacion;
}
