import { normalizarAngulo, diferenciaAngular } from '../valor/angulos.js';
import { colisionanCirculos } from '../servicios/colisiones.js';
import { EstadoPatrulla } from './estados/estadoPatrulla.js';
import { EstadoPersecucion } from './estados/estadoPersecucion.js';
import { EstadoEvasiva } from './estados/estadoEvasiva.js';
import {
    ALCANCE_DISPARO,
    ALINEACION_AVANCE,
    DISTANCIA_HUIDA,
    MARGEN_COBERTURA,
    MARGEN_DISTANCIA,
    RADIO_PATRULLA,
    TOLERANCIA_DISPARO,
    TOLERANCIA_GIRO
} from './constantesIA.js';

/**
 * IA de un tanque enemigo.
 *
 * Implementa el patrón Estado: delega el comportamiento en el estado actual
 * (patrulla → persecución → evasiva) y lo reemplaza cuando el estado decide
 * una transición. No depende de Phaser ni del DOM: recibe el contexto del
 * mundo (jugador y muros) y alimenta al Tanque con una entrada sintética.
 */
export class EnemigoIA {
    #tanque;
    #estados;
    #estadoActual;
    #puntosPatrulla;
    #indicePatrulla;
    #objetivo;

    constructor({ tanque, origenPatrulla = null, radioPatrulla = RADIO_PATRULLA } = {}) {
        if (!tanque) {
            throw new Error('EnemigoIA requiere un tanque');
        }

        this.#tanque = tanque;
        this.#estados = {
            patrulla: new EstadoPatrulla(),
            persecucion: new EstadoPersecucion(),
            evasiva: new EstadoEvasiva()
        };
        this.#estadoActual = this.#estados.patrulla;
        this.#objetivo = { x: tanque.x, y: tanque.y };

        const radio = Number.isFinite(radioPatrulla) && radioPatrulla > 0
            ? radioPatrulla
            : RADIO_PATRULLA;
        const origen = {
            x: Number.isFinite(origenPatrulla?.x) ? origenPatrulla.x : tanque.x,
            y: Number.isFinite(origenPatrulla?.y) ? origenPatrulla.y : tanque.y
        };

        this.#puntosPatrulla = [
            { x: origen.x, y: origen.y - radio },
            { x: origen.x + radio, y: origen.y },
            { x: origen.x, y: origen.y + radio },
            { x: origen.x - radio, y: origen.y }
        ];
        this.#indicePatrulla = 0;
    }

    get tanque() { return this.#tanque; }
    get estadoActual() { return this.#estadoActual.nombre; }
    get objetivoMovimiento() { return { ...this.#objetivo }; }
    get porcentajeVida() { return this.#tanque.porcentajeVida; }

    /**
     * Avanza un frame de IA.
     * @param {number} dt segundos
     * @param {{jugador?: {x: number, y: number}, muros?: Array<object>}} contexto
     */
    actualizar(dt, contexto = {}) {
        if (!this.#tanque || this.#tanque.estaDestruido) {
            return null;
        }
        if (!Number.isFinite(dt) || dt <= 0) {
            return null;
        }

        const siguiente = this.#estadoActual.evaluarTransicion(this, contexto);
        if (typeof siguiente === 'string') {
            this.#cambiarEstado(siguiente);
        }

        const entrada = this.#estadoActual.calcularEntrada(this, dt, contexto) ?? entradaVacia();
        this.#tanque.actualizar(dt, entrada);

        return entrada;
    }

    /**
     * Indica si la torreta está alineada con un objetivo y dentro del alcance.
     * Lo usan los estados para decidir si disparar.
     * @param {number} x
     * @param {number} y
     * @returns {boolean}
     */
    puedeDispararA(x, y) {
        if (!Number.isFinite(x) || !Number.isFinite(y)) {
            return false;
        }

        const dx = x - this.#tanque.x;
        const dy = y - this.#tanque.y;
        const distancia = Math.hypot(dx, dy);

        if (distancia < 1 || distancia > ALCANCE_DISPARO) {
            return false;
        }

        const angulo = normalizarAngulo((Math.atan2(dx, -dy) * 180) / Math.PI);
        return Math.abs(diferenciaAngular(this.#tanque.anguloTorreta, angulo)) <= TOLERANCIA_DISPARO;
    }

    #cambiarEstado(nombre) {
        const siguiente = this.#estados[nombre];
        if (!siguiente || siguiente === this.#estadoActual) {
            return;
        }

        this.#estadoActual.salir(this);
        this.#estadoActual = siguiente;
        this.#estadoActual.entrar(this);
    }

    /**
     * Distancia al jugador. Si el contexto no lo define, es infinita.
     * @param {{jugador?: {x: number, y: number}}} contexto
     * @returns {number}
     */
    distanciaAlJugador(contexto = {}) {
        const jugador = contexto.jugador;
        if (!jugador || !Number.isFinite(jugador.x) || !Number.isFinite(jugador.y)) {
            return Infinity;
        }
        return Math.hypot(jugador.x - this.#tanque.x, jugador.y - this.#tanque.y);
    }

    /**
     * Distancia del tanque a un punto.
     * @param {number} x
     * @param {number} y
     * @returns {number}
     */
    distanciaA(x, y) {
        return Math.hypot(x - this.#tanque.x, y - this.#tanque.y);
    }

    /**
     * Construye la entrada de control para dirigirse a un punto.
     *
     * El casco gira hacia el objetivo y solo avanza cuando está alineado. Si
     * se indica una distancia a mantener, retrocede cuando queda demasiado
     * cerca.
     *
     * @param {number} x
     * @param {number} y
     * @param {{mantenerDistancia?: number}} opciones
     * @returns {{adelante: boolean, atras: boolean, girarIzquierda: boolean, girarDerecha: boolean, disparar: boolean}}
     */
    entradaHacia(x, y, { mantenerDistancia = 0 } = {}) {
        const entrada = entradaVacia();

        if (!Number.isFinite(x) || !Number.isFinite(y)) {
            return entrada;
        }

        const dx = x - this.#tanque.x;
        const dy = y - this.#tanque.y;
        const distancia = Math.hypot(dx, dy);
        const anguloObjetivo = normalizarAngulo((Math.atan2(dx, -dy) * 180) / Math.PI);
        const diferencia = diferenciaAngular(this.#tanque.anguloCasco, anguloObjetivo);

        if (diferencia > TOLERANCIA_GIRO) {
            entrada.girarDerecha = true;
        } else if (diferencia < -TOLERANCIA_GIRO) {
            entrada.girarIzquierda = true;
        }

        if (Math.abs(diferencia) <= ALINEACION_AVANCE) {
            if (distancia > mantenerDistancia + MARGEN_DISTANCIA) {
                entrada.adelante = true;
            } else if (mantenerDistancia > 0 && distancia < mantenerDistancia - MARGEN_DISTANCIA) {
                entrada.atras = true;
            }
        }

        return entrada;
    }

    /**
     * Punto de patrulla actual, salteando los que estén tapados por muros.
     * @param {{muros?: Array<object>}} contexto
     * @returns {{x: number, y: number}}
     */
    puntoPatrullaActual(contexto = {}) {
        const muros = Array.isArray(contexto.muros) ? contexto.muros : [];

        for (let intento = 0; intento < this.#puntosPatrulla.length; intento += 1) {
            const punto = this.#puntosPatrulla[this.#indicePatrulla];
            if (!this.#puntoBloqueado(punto, muros)) {
                return punto;
            }
            this.avanzarPatrulla();
        }

        return { x: this.#tanque.x, y: this.#tanque.y };
    }

    #puntoBloqueado(punto, muros) {
        return muros.some((muro) =>
            muro &&
            muro.activo !== false &&
            colisionanCirculos(
                { x: punto.x, y: punto.y, radio: this.#tanque.radio },
                muro
            )
        );
    }

    /** Pasa al siguiente punto del recorrido de patrulla. */
    avanzarPatrulla() {
        this.#indicePatrulla = (this.#indicePatrulla + 1) % this.#puntosPatrulla.length;
    }

    /**
     * Punto de cobertura: detrás del muro más cercano, del lado opuesto al
     * jugador. Sin muros, se aleja en línea recta.
     * @param {{jugador?: {x: number, y: number}, muros?: Array<object>}} contexto
     * @returns {{x: number, y: number}}
     */
    buscarPuntoDeCobertura(contexto = {}) {
        const jugador = contexto.jugador;
        const tanque = this.#tanque;

        if (!jugador || !Number.isFinite(jugador.x) || !Number.isFinite(jugador.y)) {
            return { x: tanque.x, y: tanque.y };
        }

        const muros = Array.isArray(contexto.muros)
            ? contexto.muros.filter((muro) => muro && muro.activo !== false)
            : [];

        if (muros.length > 0) {
            let masCercano = muros[0];
            let mejorDistancia = Math.hypot(masCercano.x - tanque.x, masCercano.y - tanque.y);

            for (const muro of muros) {
                const distancia = Math.hypot(muro.x - tanque.x, muro.y - tanque.y);
                if (distancia < mejorDistancia) {
                    mejorDistancia = distancia;
                    masCercano = muro;
                }
            }

            const dx = masCercano.x - jugador.x;
            const dy = masCercano.y - jugador.y;
            const distancia = Math.hypot(dx, dy);
            const margen = masCercano.radio + tanque.radio + MARGEN_COBERTURA;

            if (distancia > 0) {
                return {
                    x: masCercano.x + (dx / distancia) * margen,
                    y: masCercano.y + (dy / distancia) * margen
                };
            }
        }

        const dx = tanque.x - jugador.x;
        const dy = tanque.y - jugador.y;
        const distancia = Math.hypot(dx, dy) || 1;

        return {
            x: tanque.x + (dx / distancia) * DISTANCIA_HUIDA,
            y: tanque.y + (dy / distancia) * DISTANCIA_HUIDA
        };
    }

    /**
     * Orienta la torreta hacia un punto del mundo.
     * @param {number} x
     * @param {number} y
     */
    apuntarA(x, y) {
        this.#tanque.apuntarA(x, y);
    }

    /**
     * Registra el punto que el estado actual intenta alcanzar. Se expone para
     * depuración y pruebas de comportamiento.
     * @param {number} x
     * @param {number} y
     */
    establecerObjetivo(x, y) {
        if (!Number.isFinite(x) || !Number.isFinite(y)) {
            return;
        }
        this.#objetivo = { x, y };
    }
}

function entradaVacia() {
    return {
        adelante: false,
        atras: false,
        girarIzquierda: false,
        girarDerecha: false,
        disparar: false
    };
}
