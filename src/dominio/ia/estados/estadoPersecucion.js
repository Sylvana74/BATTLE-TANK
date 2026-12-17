import { EstadoEnemigo } from './estadoEnemigo.js';
import { UMBRAL_EVASIVA } from '../constantesIA.js';

/**
 * Persecución: se acerca al jugador, lo apunta y mantiene una distancia de
 * combate.
 *
 * Si un muro tapa la línea al jugador, rodea por el flanco en lugar de
 * empujar contra el obstáculo. Si recibe fuego, se desplaza lateralmente un
 * instante sin dejar de apuntar. Si su vida baja del umbral, pasa a evasiva; si
 * el jugador escapa, vuelve a patrullar.
 */
export class EstadoPersecucion extends EstadoEnemigo {
    get nombre() {
        return 'persecucion';
    }

    evaluarTransicion(enemigo, contexto) {
        if (enemigo.porcentajeVida <= UMBRAL_EVASIVA) {
            return 'evasiva';
        }

        if (enemigo.distanciaAlJugador(contexto) > enemigo.radioPerdida) {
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

        const muros = Array.isArray(contexto?.muros) ? contexto.muros : [];
        const conVista = enemigo.hayLineaDeVistaAJugador(contexto);
        const evasion = enemigo.tanque.impactoReciente
            ? enemigo.puntoDeEvasion(jugador, muros)
            : null;

        let destino;
        let mantenerDistancia;

        if (evasion) {
            // Desvío lateral corto: esquiva sin abandonar la pelea.
            destino = evasion;
            mantenerDistancia = 0;
        } else if (conVista) {
            destino = jugador;
            mantenerDistancia = enemigo.distanciaPreferida;
        } else {
            destino = enemigo.buscarPuntoDeFlanqueo(jugador, muros);
            mantenerDistancia = 0;
        }

        enemigo.establecerObjetivo(destino.x, destino.y);

        const entrada = enemigo.entradaHacia(destino.x, destino.y, { mantenerDistancia });
        entrada.disparar = conVista && enemigo.puedeDispararA(jugador.x, jugador.y, contexto);

        return entrada;
    }
}
