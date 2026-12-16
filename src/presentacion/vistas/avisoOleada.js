export const DURACION_AVISO_OLEADA_MS = 2000;

/**
 * Un aviso de oleada solo es válido a partir de la oleada 2 y con una
 * secuencia positiva.
 * @param {object} evento
 * @returns {boolean}
 */
export function esAvisoOleadaValido(evento) {
    return Boolean(evento) &&
        typeof evento === 'object' &&
        Number.isInteger(evento.secuencia) &&
        evento.secuencia > 0 &&
        Number.isInteger(evento.oleada) &&
        evento.oleada > 1;
}

/**
 * @param {number} ultimaSecuencia
 * @param {object} evento
 * @returns {boolean}
 */
export function esAvisoOleadaNuevo(ultimaSecuencia, evento) {
    const ultima = Number.isInteger(ultimaSecuencia) ? ultimaSecuencia : 0;
    return esAvisoOleadaValido(evento) && evento.secuencia > ultima;
}

/**
 * Detecta eventos nuevos y descarta repeticiones del mismo snapshot.
 * @returns {{observar: Function, ultimaSecuencia: number}}
 */
export function crearDetectorAvisoOleada() {
    let ultimaSecuencia = 0;

    return {
        observar(evento) {
            if (!esAvisoOleadaNuevo(ultimaSecuencia, evento)) {
                return null;
            }
            ultimaSecuencia = evento.secuencia;
            return { secuencia: evento.secuencia, oleada: evento.oleada };
        },
        get ultimaSecuencia() {
            return ultimaSecuencia;
        }
    };
}

/**
 * @param {number} oleada
 * @param {Function} t traductor i18n
 * @returns {string}
 */
export function formatearAvisoOleada(oleada, t) {
    const numero = Math.trunc(Number(oleada));
    const numeroValido = Number.isFinite(numero) && numero > 1 ? numero : 2;

    if (typeof t === 'function') {
        return t('hud.avisoOleada', { oleada: numeroValido });
    }

    return `WAVE ${numeroValido}`;
}
