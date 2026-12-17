/**
 * Mapeo entre el orden de jugadores del snapshot y los tanques locales.
 *
 * El anfitrión arma el snapshot como [host, invitado]. En el invitado, su
 * propio tanque es el segundo de la lista, así que hay que invertir el orden
 * para aplicarlo a [jugador local, jugador remoto].
 */

/**
 * @param {Array<object>} jugadores tanques locales en orden [local, remoto]
 * @param {'host'|'invitado'|null} rol
 * @returns {Array<object>}
 */
export function ordenarJugadoresRemotos(jugadores = [], rol = null) {
    const lista = Array.isArray(jugadores) ? jugadores.filter(Boolean) : [];

    if (rol === 'invitado' && lista.length >= 2) {
        return [lista[1], lista[0], ...lista.slice(2)];
    }

    return lista;
}
