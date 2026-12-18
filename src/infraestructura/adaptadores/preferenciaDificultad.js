import { normalizarDificultad } from '../../dominio/servicios/dificultad.js';

const CLAVE = 'battle-tank-dificultad';

export function leerDificultadGuardada(almacen = globalThis.localStorage) {
    try {
        return normalizarDificultad(almacen?.getItem(CLAVE));
    } catch {
        return normalizarDificultad(null);
    }
}

export function guardarDificultad(valor, almacen = globalThis.localStorage) {
    const dificultad = normalizarDificultad(valor);
    try {
        almacen?.setItem(CLAVE, dificultad);
    } catch {
        return dificultad;
    }
    return dificultad;
}
