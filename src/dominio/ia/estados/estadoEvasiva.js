import { EstadoEnemigo } from './estadoEnemigo.js';
import { UMBRAL_EVASIVA } from '../constantesIA.js';

export class EstadoEvasiva extends EstadoEnemigo {
    get nombre() {
        return 'evasiva';
    }

    evaluarTransicion(enemigo) {
        return enemigo.porcentajeVida > UMBRAL_EVASIVA
            ? 'persecucion'
            : null;
    }

    calcularEntrada(enemigo, dt, contexto) {
        const jugador = contexto?.jugador;

        if (jugador) {
            enemigo.apuntarA(jugador.x, jugador.y);
        }

        const punto = enemigo.buscarPuntoDeCobertura(contexto);
        enemigo.establecerObjetivo(punto.x, punto.y);

        const entrada = enemigo.entradaHacia(punto.x, punto.y);
        entrada.disparar = jugador
            ? enemigo.puedeDispararA(jugador.x, jugador.y, contexto)
            : false;

        return entrada;
    }
}
