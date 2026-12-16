import { crearServicioIdioma } from './idioma.js';

function obtenerAlmacenamiento() {
    try {
        return typeof window !== 'undefined' ? window.localStorage : null;
    } catch {
        return null;
    }
}

function obtenerDocumento() {
    return typeof document !== 'undefined' ? document : null;
}

/** Servicio de idioma único para la aplicación en el navegador. */
export const idiomaApp = crearServicioIdioma({
    almacenamiento: obtenerAlmacenamiento(),
    documento: obtenerDocumento()
});

export function t(clave, params = null, respaldo = null) {
    return idiomaApp.t(clave, params, respaldo);
}

export function obtenerIdioma() {
    return idiomaApp.idioma;
}

export function cambiarIdioma(idioma) {
    return idiomaApp.cambiarIdioma(idioma);
}
