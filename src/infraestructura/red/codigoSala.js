const ALFABETO = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const PREFIJO_PEER = 'battle-tank-sala-';

export const LARGO_CODIGO = 5;

export function generarCodigoSala(aleatorio = Math.random) {
    let codigo = '';
    for (let i = 0; i < LARGO_CODIGO; i++) {
        const indice = Math.floor(aleatorio() * ALFABETO.length);
        codigo += ALFABETO[Math.min(ALFABETO.length - 1, Math.max(0, indice))];
    }
    return codigo;
}

export function normalizarCodigoSala(texto) {
    if (typeof texto !== 'string') {
        return '';
    }
    return texto.toUpperCase().replace(/[^A-Z0-9]/g, '');
}

export function esCodigoSalaValido(codigo) {
    return typeof codigo === 'string' &&
        codigo.length === LARGO_CODIGO &&
        [...codigo].every((letra) => ALFABETO.includes(letra));
}

export function idPeerDeSala(codigo) {
    return `${PREFIJO_PEER}${codigo.toLowerCase()}`;
}
