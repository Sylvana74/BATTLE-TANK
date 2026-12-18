export const MODOS_APUNTADO = Object.freeze(['auto', 'manual']);

export function esModoApuntadoValido(valor) {
    return typeof valor === 'string' && MODOS_APUNTADO.includes(valor);
}

export function apuntadoPorDefecto(esTactil = false) {
    return esTactil ? 'auto' : 'manual';
}

export function normalizarModoApuntado(valor, esTactil = false) {
    return esModoApuntadoValido(valor) ? valor : apuntadoPorDefecto(esTactil);
}

export function puntoEnAngulo(x, y, angulo, distancia = 100) {
    const radianes = (angulo * Math.PI) / 180;
    return {
        x: x + Math.sin(radianes) * distancia,
        y: y - Math.cos(radianes) * distancia
    };
}
