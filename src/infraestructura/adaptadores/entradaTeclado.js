import { PuertoEntrada } from '../../dominio/puertos/puertoEntrada.js';
import { esCampoDeTexto } from './campoTexto.js';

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

export const MAPEO_JUGADOR_1 = Object.freeze({
    ArrowUp: 'adelante',
    ArrowDown: 'atras',
    ArrowLeft: 'girarIzquierda',
    ArrowRight: 'girarDerecha',
    Space: 'disparar',
    KeyR: 'recargar'
});

export const MAPEO_JUGADOR_2 = Object.freeze({
    KeyW: 'adelante',
    KeyS: 'atras',
    KeyA: 'girarIzquierda',
    KeyD: 'girarDerecha',
    Enter: 'disparar',
    NumpadEnter: 'disparar'
});

export class EntradaTeclado extends PuertoEntrada {
    #estado;
    #toques;
    #controladorEventos;
    #mapeo;

    constructor(mapeo = MAPEO_COMPLETO) {
        super();
        this.#mapeo = mapeo && typeof mapeo === 'object' ? mapeo : MAPEO_COMPLETO;
        this.#estado = estadoVacio();
        this.#toques = {};
        this.#controladorEventos = new AbortController();
        this.#vincularEventos();
    }

    #vincularEventos() {
        const { signal } = this.#controladorEventos;

        document.addEventListener('keydown', (evento) => {
            const accion = this.#mapeo[evento.code];
            if (!accion || esCampoDeTexto(evento.target)) {
                return;
            }
            evento.preventDefault();
            this.#estado[accion] = true;
            this.#toques[accion] = true;
        }, { signal });

        document.addEventListener('keyup', (evento) => {
            const accion = this.#mapeo[evento.code];
            if (!accion) {
                return;
            }
            evento.preventDefault();
            this.#estado[accion] = false;
        }, { signal });

        window.addEventListener('blur', () => this.#reiniciar(), { signal });
        document.addEventListener('visibilitychange', () => {
            if (document.hidden) {
                this.#reiniciar();
            }
        }, { signal });
    }

    #reiniciar() {
        this.#estado = estadoVacio();
        this.#toques = {};
    }

    obtenerEstado() {
        const estado = { ...this.#estado, ...this.#toques };
        this.#toques = {};
        return estado;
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
