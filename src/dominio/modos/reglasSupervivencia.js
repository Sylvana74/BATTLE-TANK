import { ReglasModo } from './reglasModo.js';
import { GestorOleadas } from '../servicios/gestorOleadas.js';
import { GestorPowerUps } from '../servicios/gestorPowerUps.js';
import {
    TOTAL_OLEADAS_SUPERVIVENCIA,
    extenderOleadas
} from '../servicios/escaladoOleadas.js';
import {
    MejorasTanque,
    TIPOS_MEJORA
} from '../servicios/mejorasTanque.js';

const PUNTOS_ENEMIGO = 100;
const PUNTOS_OLEADA = 250;
const INTERVALO_POWER_UP = 10;

export class ReglasSupervivencia extends ReglasModo {
    #gestor;
    #gestorPowerUps;
    #mejoras;
    #estado;
    #oleadaPendiente;

    constructor(oleadas = [], {
        intervaloPowerUp = INTERVALO_POWER_UP,
        totalOleadas = TOTAL_OLEADAS_SUPERVIVENCIA
    } = {}) {
        super();
        this.#gestor = new GestorOleadas(extenderOleadas(oleadas, totalOleadas));
        this.#gestorPowerUps = new GestorPowerUps({ intervalo: intervaloPowerUp });
        this.#mejoras = new MejorasTanque();
        this.#estado = 'jugando';
        this.#oleadaPendiente = null;
    }

    get id() { return 'supervivencia'; }
    get nombre() { return 'Supervivencia'; }
    get estado() { return this.#estado; }

    iniciar(contexto) {
        contexto?.recargarMunicion?.();
        return this.#gestor.iniciar() ?? [];
    }

    actualizar(dt, contexto) {
        if (this.#estado !== 'jugando') {
            return;
        }
        this.#gestorPowerUps.actualizar(dt, contexto);
    }

    ajustarEnemigosOleada(cantidad) {
        this.#gestor.ajustarRestantes(cantidad);
    }

    alEliminarEnemigo(contexto) {
        contexto?.sumarPuntos?.(PUNTOS_ENEMIGO);

        if (!this.#gestor.registrarEliminacion()) {
            return null;
        }

        contexto?.sumarPuntos?.(PUNTOS_OLEADA);

        const siguientes = this.#gestor.siguienteOleada();
        if (!siguientes) {
            this.#estado = 'victoria';
            return { tipo: 'victoria' };
        }

        this.#oleadaPendiente = siguientes;
        this.#estado = 'intermedio';
        return { tipo: 'intermedio' };
    }

    alEliminarJugador(contexto) {
        const vivos = Array.isArray(contexto?.jugadores)
            ? contexto.jugadores.filter((tanque) => tanque && !tanque.estaDestruido)
            : [];

        if (vivos.length > 0) {
            return { tipo: 'respawn' };
        }

        this.#estado = 'derrota';
        return { tipo: 'derrota' };
    }

    obtenerOpcionesMejora() {
        return this.#mejoras.opcionesDisponibles().map((tipo) => ({
            tipo,
            nivel: this.#mejoras.nivel(tipo),
            maximo: TIPOS_MEJORA[tipo].maximo
        }));
    }

    aplicarMejora(tipo, contexto) {
        if (this.#estado !== 'intermedio') {
            return false;
        }
        return this.#mejoras.aplicar(tipo, contexto?.jugador);
    }

    continuar(contexto) {
        if (this.#estado !== 'intermedio' || !this.#oleadaPendiente) {
            return false;
        }

        const enemigos = this.#oleadaPendiente;
        this.#oleadaPendiente = null;
        this.#estado = 'jugando';
        contexto?.iniciarOleada?.(enemigos);
        return true;
    }

    obtenerEstadoHud() {
        return {
            oleada: this.#gestor.numeroOleada,
            totalOleadas: this.#gestor.totalOleadas,
            enemigosRestantes: this.#gestor.enemigosRestantes
        };
    }
}
