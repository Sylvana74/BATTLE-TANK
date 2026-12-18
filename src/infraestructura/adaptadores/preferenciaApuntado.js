import { esModoApuntadoValido, normalizarModoApuntado } from '../../dominio/servicios/modoApuntado.js';

const CLAVE = 'battle-tank-apuntado';

export function esPantallaTactil(ventana = globalThis.window) {
    try {
        return Boolean(ventana?.matchMedia?.('(pointer: coarse)').matches);
    } catch {
        return false;
    }
}

export function leerApuntadoGuardado(almacen = globalThis.localStorage, esTactil = esPantallaTactil()) {
    try {
        return normalizarModoApuntado(almacen?.getItem(CLAVE), esTactil);
    } catch {
        return normalizarModoApuntado(null, esTactil);
    }
}

export function guardarApuntado(valor, almacen = globalThis.localStorage, esTactil = esPantallaTactil()) {
    const modo = normalizarModoApuntado(valor, esTactil);
    if (!esModoApuntadoValido(valor)) {
        return modo;
    }
    try {
        almacen?.setItem(CLAVE, modo);
    } catch {
        return modo;
    }
    return modo;
}
