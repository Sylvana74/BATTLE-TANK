import { EstadoEnemigo } from './estadoEnemigo.js';
import { RADIO_DETECCION, UMBRAL_LLEGADA } from '../constantesIA.js';

/**
 * Patrulla: recorre puntos fijos alrededor de su origen.
 *
 * El recorrido es determinista (diamante alrededor del spawn) y salta los
 * puntos bloqueados por muros, así nunca se mueve al azar ni se traba contra
 * un obstáculo.
 */
export class EstadoPatrulla extends EstadoEnemigo {
    get nombre() {
        return 'patrulla';
    }

    evaluarTransicion(enemigo, contexto) {
        return enemigo.distanciaAlJugador(contexto) <= RADIO_DETECCION
            ? 'persecucion'
            : null;
    }

    calcularEntrada(enemigo, dt, contexto) {
        const punto = enemigo.puntoPatrullaActual(contexto);

        enemigo.apuntarA(punto.x, punto.y);
        enemigo.establecerObjetivo(punto.x, punto.y);

        if (enemigo.distanciaA(punto.x, punto.y) <= UMBRAL_LLEGADA) {
            enemigo.avanzarPatrulla();
        }

        return enemigo.entradaHacia(punto.x, punto.y);
    }
}
