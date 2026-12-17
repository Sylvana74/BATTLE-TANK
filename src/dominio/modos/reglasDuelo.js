import { ReglasModo } from './reglasModo.js';
import { GestorPowerUps } from '../servicios/gestorPowerUps.js';

const KILLS_PARA_GANAR = 5;
const VIDAS_MAXIMAS = 5;
// Una vida por cada kill posible: "llegar a 5 kills" y "dejar al rival sin
// vidas" son la misma condición y no pueden contradecirse.
const VIDAS_INICIALES = KILLS_PARA_GANAR;
const DEMORA_RESPAWN = 2;
const INTERVALO_POWER_UP = 8;
const PUNTOS_ENEMIGO = 100;

const UMBRAL_NIVEL_2 = 2;
const UMBRAL_NIVEL_3 = 4;

/**
 * Modo Duelo 1v1 contra la IA.
 *
 * Ambos tanques tienen vidas y respawn. Gana el primero en llegar a 5 kills;
 * como cada jugador arranca con 5 vidas, dejar al rival sin vidas es la misma
 * condición. Los kills suben de nivel al tanque y los power-ups del mapa
 * reponen vidas o dan bonificaciones temporales.
 */
export class ReglasDuelo extends ReglasModo {
    #vidasIniciales;
    #killsParaGanar;
    #demoraRespawn;
    #gestorPowerUps;

    #vidasJugador;
    #vidasEnemigo;
    #killsJugador;
    #killsEnemigo;
    #nivelJugador;
    #nivelEnemigo;
    #estado;
    #respawnJugador;
    #respawnEnemigo;

    constructor({
        vidasIniciales = VIDAS_INICIALES,
        killsParaGanar = KILLS_PARA_GANAR,
        demoraRespawn = DEMORA_RESPAWN,
        intervaloPowerUp = INTERVALO_POWER_UP
    } = {}) {
        super();

        this.#vidasIniciales = Number.isInteger(vidasIniciales) && vidasIniciales > 0
            ? vidasIniciales
            : VIDAS_INICIALES;
        this.#killsParaGanar = Number.isInteger(killsParaGanar) && killsParaGanar > 0
            ? killsParaGanar
            : KILLS_PARA_GANAR;
        this.#demoraRespawn = Number.isFinite(demoraRespawn) && demoraRespawn > 0
            ? demoraRespawn
            : DEMORA_RESPAWN;
        this.#gestorPowerUps = new GestorPowerUps({
            intervalo: Number.isFinite(intervaloPowerUp) && intervaloPowerUp > 0
                ? intervaloPowerUp
                : INTERVALO_POWER_UP
        });

        this.#vidasJugador = this.#vidasIniciales;
        this.#vidasEnemigo = this.#vidasIniciales;
        this.#killsJugador = 0;
        this.#killsEnemigo = 0;
        this.#nivelJugador = 1;
        this.#nivelEnemigo = 1;
        this.#estado = 'jugando';
        this.#respawnJugador = 0;
        this.#respawnEnemigo = 0;
    }

    get id() { return 'duelo'; }
    get nombre() { return 'Duelo 1v1'; }
    get estado() { return this.#estado; }

    iniciar(contexto) {
        contexto?.recargarMunicion?.();

        const spawn = contexto?.spawnEnemigo;
        return spawn ? [{ ...spawn }] : [];
    }

    actualizar(dt, contexto) {
        if (this.#estado !== 'jugando' || !Number.isFinite(dt) || dt <= 0) {
            return;
        }

        if (this.#respawnJugador > 0) {
            this.#respawnJugador -= dt;
            if (this.#respawnJugador <= 0) {
                this.#respawnJugador = 0;
                contexto?.revivirJugador?.();
            }
        }

        if (this.#respawnEnemigo > 0) {
            this.#respawnEnemigo -= dt;
            if (this.#respawnEnemigo <= 0) {
                this.#respawnEnemigo = 0;
                contexto?.revivirEnemigo?.();
            }
        }

        this.#gestorPowerUps.actualizar(dt, contexto);
    }

    alEliminarEnemigo(contexto) {
        if (this.#estado !== 'jugando') {
            return null;
        }

        contexto?.sumarPuntos?.(PUNTOS_ENEMIGO);
        this.#killsJugador += 1;
        this.#subirNivelJugador(contexto);
        this.#vidasEnemigo = Math.max(0, this.#vidasEnemigo - 1);

        if (this.#killsJugador >= this.#killsParaGanar || this.#vidasEnemigo === 0) {
            this.#estado = 'victoria';
            return { tipo: 'victoria' };
        }

        this.#respawnEnemigo = this.#demoraRespawn;
        return { tipo: 'respawn' };
    }

    alEliminarJugador(contexto) {
        if (this.#estado !== 'jugando') {
            return null;
        }

        this.#killsEnemigo += 1;
        this.#subirNivelEnemigo(contexto);
        this.#vidasJugador = Math.max(0, this.#vidasJugador - 1);

        if (this.#killsEnemigo >= this.#killsParaGanar || this.#vidasJugador === 0) {
            this.#estado = 'derrota';
            return { tipo: 'derrota' };
        }

        this.#respawnJugador = this.#demoraRespawn;
        return { tipo: 'respawn' };
    }

    #subirNivelJugador(contexto) {
        const objetivo = this.#nivelPorKills(this.#killsJugador);
        const tanque = contexto?.jugador;

        while (this.#nivelJugador < objetivo) {
            this.#nivelJugador += 1;
            tanque?.mejorarVelocidad?.(1.15);
            tanque?.arma?.mejorarDanio?.(8);
        }
    }

    #subirNivelEnemigo(contexto) {
        const objetivo = this.#nivelPorKills(this.#killsEnemigo);
        const tanque = Array.isArray(contexto?.enemigos)
            ? contexto.enemigos.find((candidato) => candidato && !candidato.estaDestruido)
            : null;

        while (this.#nivelEnemigo < objetivo) {
            this.#nivelEnemigo += 1;
            tanque?.mejorarVelocidad?.(1.15);
            tanque?.arma?.mejorarDanio?.(8);
        }
    }

    #nivelPorKills(kills) {
        if (kills >= UMBRAL_NIVEL_3) {
            return 3;
        }
        if (kills >= UMBRAL_NIVEL_2) {
            return 2;
        }
        return 1;
    }

    /**
     * Repone una vida (power-up de vida), sin superar el máximo.
     * @returns {boolean} true si sumó una vida
     */
    reponerVida() {
        if (this.#vidasJugador >= VIDAS_MAXIMAS) {
            return false;
        }
        this.#vidasJugador += 1;
        return true;
    }

    obtenerEstadoHud() {
        return {
            killsJugador: this.#killsJugador,
            killsEnemigo: this.#killsEnemigo,
            killsParaGanar: this.#killsParaGanar,
            vidasJugador: this.#vidasJugador,
            vidasEnemigo: this.#vidasEnemigo,
            nivelJugador: this.#nivelJugador,
            nivelEnemigo: this.#nivelEnemigo,
            respawnJugador: Number(this.#respawnJugador.toFixed(1)),
            respawnEnemigo: Number(this.#respawnEnemigo.toFixed(1))
        };
    }
}
