/** Intervalo base de la recarga pasiva: segundos por cada bala recuperada. */
export const INTERVALO_RECARGA_PASIVA = 1.5;

/** Intervalo acelerado de recarga pasiva cuando queda poca munición o ninguna. */
export const INTERVALO_RECARGA_PASIVA_BAJA = 1;

/** Fracción de munición considerada baja para acelerar la recarga pasiva. */
export const UMBRAL_RECARGA_PASIVA_BAJA = 0.25;

/**
 * Intervalo de la recarga de emergencia: se activa con el cargador vacío y
 * recupera una bala cada 0.65 s hasta alcanzar el umbral de emergencia.
 */
export const INTERVALO_RECARGA_PASIVA_EMERGENCIA = 0.65;

/** Balas máximas que recupera la recarga de emergencia antes de volver al ritmo normal. */
export const UMBRAL_RECARGA_EMERGENCIA = 8;

/** Duración de la recarga manual solicitada por el jugador (R o toque). */
export const DURACION_RECARGA_MANUAL = 1.8;

/**
 * Objeto de valor: Arma.
 *
 * Encapsula munición limitada, cadencia de disparo (cooldown), potencia, una
 * recarga pasiva más rápida cuando la munición escasea, una recarga de
 * emergencia más rápida con el cargador vacío y una recarga manual rápida.
 * No depende de Phaser ni del DOM: el tiempo se recibe como dt en segundos.
 */
export class Arma {
    #municionMaxima;
    #municionActual;
    #cadencia;
    #cooldownRestante;
    #danio;
    #velocidadBala;
    #disparoTripleRestante;
    #intervaloRecargaPasiva;
    #intervaloRecargaPasivaBaja;
    #umbralRecargaPasivaBaja;
    #intervaloRecargaEmergencia;
    #tiempoRecargaPasiva;
    #emergenciaPasiva;
    #recargaManualRestante;

    constructor({
        municionMaxima = 30,
        cadencia = 0.35,
        danio = 25,
        velocidadBala = 520,
        intervaloRecarga = INTERVALO_RECARGA_PASIVA,
        intervaloRecargaBaja = INTERVALO_RECARGA_PASIVA_BAJA,
        umbralRecargaBaja = UMBRAL_RECARGA_PASIVA_BAJA,
        intervaloRecargaEmergencia = INTERVALO_RECARGA_PASIVA_EMERGENCIA
    } = {}) {
        this.#municionMaxima = enteroNoNegativo(municionMaxima, 30);
        this.#municionActual = this.#municionMaxima;
        this.#cadencia = numeroPositivo(cadencia, 0.35);
        this.#cooldownRestante = 0;
        this.#danio = numeroPositivo(danio, 25);
        this.#velocidadBala = numeroPositivo(velocidadBala, 520);
        this.#disparoTripleRestante = 0;
        this.#intervaloRecargaPasiva = numeroPositivo(
            intervaloRecarga,
            INTERVALO_RECARGA_PASIVA
        );
        this.#intervaloRecargaPasivaBaja = numeroPositivo(
            intervaloRecargaBaja,
            INTERVALO_RECARGA_PASIVA_BAJA
        );
        this.#umbralRecargaPasivaBaja = fraccion(
            umbralRecargaBaja,
            UMBRAL_RECARGA_PASIVA_BAJA
        );
        this.#intervaloRecargaEmergencia = numeroPositivo(
            intervaloRecargaEmergencia,
            INTERVALO_RECARGA_PASIVA_EMERGENCIA
        );
        this.#tiempoRecargaPasiva = 0;
        this.#emergenciaPasiva = false;
        this.#recargaManualRestante = 0;
    }

    get municionActual() { return this.#municionActual; }
    get municionMaxima() { return this.#municionMaxima; }
    get cooldownRestante() { return this.#cooldownRestante; }
    get cadencia() { return this.#cadencia; }
    get danio() { return this.#danio; }
    get velocidadBala() { return this.#velocidadBala; }
    get sinMunicion() { return this.#municionActual === 0; }
    get puedeDisparar() {
        return this.#municionActual > 0
            && this.#cooldownRestante <= 0
            && this.#recargaManualRestante <= 0;
    }
    get disparoTripleActivo() { return this.#disparoTripleRestante > 0; }
    get segundosDisparoTriple() { return this.#disparoTripleRestante; }
    /** true mientras dura la recarga manual solicitada por el jugador. */
    get recargando() { return this.#recargaManualRestante > 0; }
    /** Segundos restantes de la recarga manual (0 si no hay recarga manual). */
    get segundosRecargaManual() { return this.#recargaManualRestante; }
    /** true mientras la recarga de emergencia está activa (cargador vacío). */
    get enRecargaEmergencia() { return this.#emergenciaPasiva; }
    /** Umbral de balas que alcanza la recarga de emergencia. */
    get umbralRecargaEmergencia() {
        return Math.min(UMBRAL_RECARGA_EMERGENCIA, this.#municionMaxima);
    }

    /**
     * Activa el disparo triple temporal.
     * @param {number} duracion segundos
     */
    activarDisparoTriple(duracion = 5) {
        if (!Number.isFinite(duracion) || duracion <= 0) {
            return;
        }
        this.#disparoTripleRestante = Math.max(this.#disparoTripleRestante, duracion);
    }

    /**
     * Intenta consumir un disparo.
     * @returns {boolean} false si no hay munición, hay recarga manual o cooldown
     */
    consumirDisparo() {
        if (!this.puedeDisparar) {
            return false;
        }

        this.#municionActual -= 1;
        this.#cooldownRestante = this.#cadencia;
        if (this.#municionActual === 0) {
            this.#emergenciaPasiva = true;
        }
        return true;
    }

    /**
     * Inicia la recarga manual rápida (llena el cargador en ~1.8 s).
     * Idempotente: no reinicia una recarga en curso ni actúa con cargador lleno.
     * @returns {boolean} true si la recarga manual comenzó ahora
     */
    iniciarRecargaManual() {
        if (this.recargando || this.#municionActual >= this.#municionMaxima) {
            return false;
        }
        this.#recargaManualRestante = DURACION_RECARGA_MANUAL;
        return true;
    }

    /**
     * Sincroniza la recarga manual desde una réplica de red.
     * @param {number} segundos restantes; 0 cancela la recarga manual
     */
    ajustarRecargaManual(segundos) {
        if (!Number.isFinite(segundos) || segundos < 0) {
            return;
        }
        this.#recargaManualRestante = Math.min(DURACION_RECARGA_MANUAL, segundos);
    }

    /**
     * Aumenta el daño por disparo.
     * @param {number} cantidad
     */
    mejorarDanio(cantidad = 10) {
        if (!Number.isFinite(cantidad) || cantidad <= 0) {
            return;
        }
        this.#danio += cantidad;
    }

    /**
     * Reduce la espera entre disparos.
     * @param {number} factor multiplicador entre 0 y 1
     */
    mejorarCadencia(factor = 0.9) {
        if (!Number.isFinite(factor) || factor <= 0 || factor >= 1) {
            return;
        }
        this.#cadencia = Math.max(0.1, this.#cadencia * factor);
    }

    /**
     * Fija la munición actual (réplica de red), entre 0 y el máximo.
     * Cancela la recarga manual: el estado de la réplica manda.
     * @param {number} cantidad
     */
    ajustarMunicion(cantidad) {
        if (!Number.isFinite(cantidad)) {
            return;
        }
        this.#municionActual = Math.min(
            this.#municionMaxima,
            Math.max(0, Math.floor(cantidad))
        );
        this.#recargaManualRestante = 0;
        if (this.#municionActual >= this.#municionMaxima) {
            this.#tiempoRecargaPasiva = 0;
        }
        if (this.#municionActual === 0) {
            this.#emergenciaPasiva = true;
        } else if (this.#municionActual >= this.umbralRecargaEmergencia) {
            this.#emergenciaPasiva = false;
        }
    }

    /**
     * Recarga munición sin superar el máximo.
     * @param {number} cantidad
     * @returns {number} munición efectivamente recuperada
     */
    recargar(cantidad) {
        if (!Number.isFinite(cantidad) || cantidad <= 0) {
            return 0;
        }

        const disponible = this.#municionMaxima - this.#municionActual;
        const recuperada = Math.min(disponible, Math.floor(cantidad));
        this.#municionActual += recuperada;
        if (this.#municionActual >= this.#municionMaxima) {
            this.#tiempoRecargaPasiva = 0;
        }
        if (this.#municionActual >= this.umbralRecargaEmergencia) {
            this.#emergenciaPasiva = false;
        }
        return recuperada;
    }

    /**
     * Enfría el arma, avanza la recarga manual (si la hay) o la recarga pasiva.
     * Valores inválidos o no positivos se ignoran.
     * @param {number} dt segundos
     */
    actualizar(dt) {
        if (!Number.isFinite(dt) || dt <= 0) {
            return;
        }

        // El épsilon evita que un residuo de punto flotante (p. ej. 5e-17)
        // deje el arma bloqueada cuando el cooldown ya terminó.
        const restante = this.#cooldownRestante - dt;
        this.#cooldownRestante = restante > 1e-6 ? restante : 0;

        if (this.#disparoTripleRestante > 0) {
            this.#disparoTripleRestante = Math.max(0, this.#disparoTripleRestante - dt);
        }

        if (this.#recargaManualRestante > 0) {
            this.#actualizarRecargaManual(dt);
            return;
        }

        this.#actualizarRecargaPasiva(dt);
    }

    #actualizarRecargaManual(dt) {
        const restante = this.#recargaManualRestante - dt;
        if (restante > 1e-6) {
            this.#recargaManualRestante = restante;
            return;
        }

        this.#recargaManualRestante = 0;
        this.#municionActual = this.#municionMaxima;
        this.#tiempoRecargaPasiva = 0;
        this.#emergenciaPasiva = false;
    }

    #actualizarRecargaPasiva(dt) {
        if (this.#municionActual >= this.#municionMaxima) {
            this.#tiempoRecargaPasiva = 0;
            return;
        }

        const umbralBajo = Math.ceil(this.#municionMaxima * this.#umbralRecargaPasivaBaja);
        const umbralEmergencia = this.umbralRecargaEmergencia;
        if (this.#municionActual >= umbralEmergencia) {
            this.#emergenciaPasiva = false;
        }
        this.#tiempoRecargaPasiva += dt;

        while (this.#municionActual < this.#municionMaxima) {
            const enEmergencia = this.#emergenciaPasiva
                && this.#municionActual < umbralEmergencia;
            const intervalo = enEmergencia
                ? this.#intervaloRecargaEmergencia
                : this.#municionActual <= umbralBajo
                    ? this.#intervaloRecargaPasivaBaja
                    : this.#intervaloRecargaPasiva;

            if (this.#tiempoRecargaPasiva + 1e-9 < intervalo) {
                break;
            }

            this.#tiempoRecargaPasiva = Math.max(0, this.#tiempoRecargaPasiva - intervalo);
            this.#municionActual += 1;

            if (this.#municionActual >= umbralEmergencia) {
                this.#emergenciaPasiva = false;
            }
        }

        if (this.#municionActual >= this.#municionMaxima) {
            this.#tiempoRecargaPasiva = 0;
        }
    }
}

function numeroPositivo(valor, defecto) {
    return Number.isFinite(valor) && valor > 0 ? valor : defecto;
}

function enteroNoNegativo(valor, defecto) {
    if (!Number.isFinite(valor) || valor < 0) {
        return defecto;
    }
    return Math.floor(valor);
}

function fraccion(valor, defecto) {
    if (!Number.isFinite(valor)) {
        return defecto;
    }
    return Math.min(1, Math.max(0, valor));
}
