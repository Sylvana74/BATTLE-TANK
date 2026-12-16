import { EstadoEnemigo } from './estadoEnemigo.js';
import {
    DISTANCIA_PREFERIDA,
    RADIO_PERDIDA,
    UMBRAL_EVASIVA
} from '../constantesIA.js';

/**
 * Persecución: se acerca al jugador, lo apunta y mantiene una distancia de
 * combate. Si su vida baja del umbral, pasa a evasiva; si el jugador escapa,
 * vuelve a patrullar.
 */
export class EstadoPersecucion extends EstadoEnemigo {
    get nombre() {
        return 'persecucion';
    }

    evaluarTransicion(enemigo, contexto) {
        if (enemigo.porcentajeVida <= UMBRAL_EVASIVA) {
            return 'evasiva';
        }

        if (enemigo.distanciaAlJugador(contexto) > RADIO_PERDIDA) {
            return 'patrulla';
        }

        return null;
    }

    calcularEntrada(enemigo, dt, contexto) {
        const jugador = contexto?.jugador;

        if (!jugador) {
            return enemigo.entradaHacia(enemigo.tanque.x, enemigo.tanque.y);
        }

        enemigo.apuntarA(jugador.x, jugador.y);
        enemigo.establecerObjetivo(jugador.x, jugador.y);

        const entrada = enemigo.entradaHacia(jugador.x, jugador.y, {
            mantenerDistancia: DISTANCIA_PREFERIDA
        });
        entrada.disparar = enemigo.puedeDispararA(jugador.x, jugador.y);

        return entrada;
    }
}
