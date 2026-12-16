import { TEXTOS } from './textos.js';

export const IDIOMAS = Object.freeze(['en', 'es']);
export const IDIOMA_POR_DEFECTO = 'en';
export const CLAVE_ALMACENAMIENTO = 'battleTank.idioma';
export const CLAVE_TUTORIAL = 'battleTank.tutorial';

/** @param {unknown} valor @returns {boolean} */
export function esIdiomaValido(valor) {
    return typeof valor === 'string' && IDIOMAS.includes(valor.trim().toLowerCase());
}

/**
 * Devuelve un idioma soportado; cualquier valor inválido cae al idioma por
 * defecto (inglés).
 * @param {unknown} valor
 * @param {'en'|'es'} porDefecto
 * @returns {'en'|'es'}
 */
export function normalizarIdioma(valor, porDefecto = IDIOMA_POR_DEFECTO) {
    if (esIdiomaValido(valor)) {
        return valor.trim().toLowerCase();
    }
    return esIdiomaValido(porDefecto) ? porDefecto.trim().toLowerCase() : IDIOMA_POR_DEFECTO;
}

function tieneClave(objeto, clave) {
    return Boolean(objeto) && Object.prototype.hasOwnProperty.call(objeto, clave);
}

function interpolar(texto, params) {
    if (!params || typeof params !== 'object') {
        return texto;
    }

    return texto.replace(/\{(\w+)\}/g, (coincidencia, nombre) => (
        tieneClave(params, nombre) ? String(params[nombre] ?? '') : coincidencia
    ));
}

/**
 * Traduce una clave con fallback al idioma por defecto y luego al respaldo.
 * @param {string} clave
 * @param {'en'|'es'|string} idioma
 * @param {Record<string, unknown>|null} params
 * @param {Record<string, Record<string, string>>} textos
 * @param {string|null} respaldo
 * @returns {string}
 */
export function traducir(
    clave,
    idioma = IDIOMA_POR_DEFECTO,
    params = null,
    textos = TEXTOS,
    respaldo = null
) {
    if (typeof clave !== 'string' || clave.length === 0) {
        return '';
    }

    const idiomaSeguro = normalizarIdioma(idioma);
    const diccionario = textos?.[idiomaSeguro] ?? {};
    const diccionarioBase = textos?.[IDIOMA_POR_DEFECTO] ?? {};

    let texto;
    if (tieneClave(diccionario, clave) && typeof diccionario[clave] === 'string') {
        texto = diccionario[clave];
    } else if (tieneClave(diccionarioBase, clave) && typeof diccionarioBase[clave] === 'string') {
        texto = diccionarioBase[clave];
    } else if (typeof respaldo === 'string') {
        texto = respaldo;
    } else {
        return clave;
    }

    return interpolar(texto, params);
}

/** Lee la preferencia guardada sin romper si el almacenamiento no está disponible. */
export function leerIdiomaGuardado(almacenamiento) {
    if (!almacenamiento || typeof almacenamiento.getItem !== 'function') {
        return IDIOMA_POR_DEFECTO;
    }

    try {
        const guardado = almacenamiento.getItem(CLAVE_ALMACENAMIENTO);
        return esIdiomaValido(guardado) ? normalizarIdioma(guardado) : IDIOMA_POR_DEFECTO;
    } catch {
        return IDIOMA_POR_DEFECTO;
    }
}

function guardarIdioma(almacenamiento, idioma) {
    if (!almacenamiento || typeof almacenamiento.setItem !== 'function') {
        return;
    }

    try {
        almacenamiento.setItem(CLAVE_ALMACENAMIENTO, idioma);
    } catch {
        // El idioma sigue activo en memoria aunque el navegador bloquee storage.
    }
}

export function leerTutorialGuardado(almacenamiento) {
    if (!almacenamiento || typeof almacenamiento.getItem !== 'function') {
        return null;
    }
    try {
        const guardado = almacenamiento.getItem(CLAVE_TUTORIAL);
        if (!guardado) {
            return null;
        }
        return JSON.parse(guardado);
    } catch {
        return null;
    }
}

export function guardarTutorial(almacenamiento, completado) {
    if (!almacenamiento || typeof almacenamiento.setItem !== 'function') {
        return;
    }
    try {
        almacenamiento.setItem(CLAVE_TUTORIAL, JSON.stringify({ completado, ultimoPaso: 3 }));
    } catch {
        // El tutorial sigue activo en memoria aunque el navegador bloquee storage.
    }
}

/**
 * Servicio de idioma con estado propio, persistencia opcional y suscripción.
 * No depende del DOM: `documento` y `almacenamiento` se inyectan.
 */
export function crearServicioIdioma({
    almacenamiento = null,
    documento = null,
    idiomaInicial = null,
    textos = TEXTOS
} = {}) {
    let idioma = esIdiomaValido(idiomaInicial)
        ? normalizarIdioma(idiomaInicial)
        : leerIdiomaGuardado(almacenamiento);
    const oyentes = new Set();

    const aplicarDocumento = () => {
        const raiz = documento?.documentElement;
        if (raiz) {
            raiz.lang = idioma;
        }
    };

    const servicio = {
        get idioma() {
            return idioma;
        },
        get idiomas() {
            return IDIOMAS;
        },
        t(clave, params = null, respaldo = null) {
            return traducir(clave, idioma, params, textos, respaldo);
        },
        tieneClave(clave, idiomaConsulta = idioma) {
            const idiomaSeguro = normalizarIdioma(idiomaConsulta);
            return tieneClave(textos?.[idiomaSeguro], clave)
                || tieneClave(textos?.[IDIOMA_POR_DEFECTO], clave);
        },
        cambiarIdioma(nuevoIdioma) {
            if (!esIdiomaValido(nuevoIdioma)) {
                return false;
            }

            const siguiente = normalizarIdioma(nuevoIdioma);
            if (siguiente === idioma) {
                aplicarDocumento();
                return false;
            }

            idioma = siguiente;
            guardarIdioma(almacenamiento, idioma);
            aplicarDocumento();

            for (const oyente of [...oyentes]) {
                try {
                    oyente(idioma, servicio);
                } catch (error) {
                    if (typeof console !== 'undefined' && typeof console.error === 'function') {
                        console.error('No se pudo actualizar un componente al cambiar de idioma:', error);
                    }
                }
            }

            return true;
        },
        suscribir(oyente) {
            if (typeof oyente !== 'function') {
                return () => {};
            }
            oyentes.add(oyente);
            return () => oyentes.delete(oyente);
        },
        aplicarDocumento
    };

    aplicarDocumento();
    return servicio;
}
