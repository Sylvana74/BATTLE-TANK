import { EstadoEnemigo } from './estadoEnemigo.js';
import { UMBRAL_LLEGADA } from '../constantesIA.js';

export class EstadoPatrulla extends EstadoEnemigo {
    get nombre() {
        return 'patrulla';
    }

    evaluarTransicion(enemigo, contexto) {
        return enemigo.distanciaAlJugador(contexto) <= enemigo.radioDeteccion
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
