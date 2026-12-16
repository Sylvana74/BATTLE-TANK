import { PuertoEntrada } from '../../dominio/puertos/puertoEntrada.js';

/** Un solo jugador: flechas y WASD juntos. */
export const MAPEO_COMPLETO = Object.freeze({
    ArrowUp: 'adelante',
    KeyW: 'adelante',
    ArrowDown: 'atras',
    KeyS: 'atras',
    ArrowLeft: 'girarIzquierda',
    KeyA: 'girarIzquierda',
    ArrowRight: 'girarDerecha',
    KeyD: 'girarDerecha',
    Space: 'disparar',
    KeyR: 'recargar'
});

/** Jugador 1 en teclado dividido: flechas + Espacio. */
export const MAPEO_JUGADOR_1 = Object.freeze({
    ArrowUp: 'adelante',
    ArrowDown: 'atras',
    ArrowLeft: 'girarIzquierda',
    ArrowRight: 'girarDerecha',
    Space: 'disparar',
    KeyR: 'recargar'
});

/** Jugador 2 en teclado dividido: WASD + Enter. */
export const MAPEO_JUGADOR_2 = Object.freeze({
    KeyW: 'adelante',
    KeyS: 'atras',
    KeyA: 'girarIzquierda',
    KeyD: 'girarDerecha',
    Enter: 'disparar',
    NumpadEnter: 'disparar'
});

/**
 * Adaptador de entrada por teclado.
 *
 * Traduce eventos del DOM al contrato de PuertoEntrada. No conoce reglas de
 * juego: solo informa qué teclas están presionadas en cada momento. El mapeo
 * es configurable para poder dividir el teclado entre dos jugadores.
 */
export class EntradaTeclado extends PuertoEntrada {
    #estado;
    #controladorEventos;
    #mapeo;

    constructor(mapeo = MAPEO_COMPLETO) {
        super();
        this.#mapeo = mapeo && typeof mapeo === 'object' ? mapeo : MAPEO_COMPLETO;
        this.#estado = estadoVacio();
        this.#controladorEventos = new AbortController();
        this.#vincularEventos();
    }

    #vincularEventos() {
        const { signal } = this.#controladorEventos;

        document.addEventListener('keydown', (evento) => {
            const accion = this.#mapeo[evento.code];
            if (!accion) {
                return;
            }
            evento.preventDefault();
            this.#estado[accion] = true;
        }, { signal });

        document.addEventListener('keyup', (evento) => {
            const accion = this.#mapeo[evento.code];
            if (!accion) {
                return;
            }
            evento.preventDefault();
            this.#estado[accion] = false;
        }, { signal });

        // Si la ventana pierde el foco, evitamos que una tecla quede "pegada".
        window.addEventListener('blur', () => this.#reiniciar(), { signal });
        document.addEventListener('visibilitychange', () => {
            if (document.hidden) {
                this.#reiniciar();
            }
        }, { signal });
    }

    #reiniciar() {
        this.#estado = estadoVacio();
    }

    obtenerEstado() {
        return { ...this.#estado };
    }

    destruir() {
        this.#controladorEventos.abort();
    }
}

function estadoVacio() {
    return {
        adelante: false,
        atras: false,
        girarIzquierda: false,
        girarDerecha: false,
        disparar: false,
        recargar: false
    };
}
