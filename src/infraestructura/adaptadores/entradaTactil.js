import { PuertoEntrada } from '../../dominio/puertos/puertoEntrada.js';

const ACCIONES_VALIDAS = new Set([
    'adelante',
    'atras',
    'girarIzquierda',
    'girarDerecha',
    'disparar'
]);

/**
 * Adaptador de entrada táctil por botones en pantalla.
 *
 * Usa Pointer Events para funcionar igual con dedo, mouse o lápiz. Cada botón
 * captura su propio puntero, así se pueden mantener dos botones a la vez sin
 * que uno cancele al otro.
 */
export class EntradaTactil extends PuertoEntrada {
    #estado;
    #controladorEventos;

    constructor(selectorBotones = '[data-accion]') {
        super();
        this.#estado = estadoVacio();
        this.#controladorEventos = new AbortController();
        this.#vincularEventos(selectorBotones);
    }

    #vincularEventos(selectorBotones) {
        const { signal } = this.#controladorEventos;
        const botones = document.querySelectorAll(selectorBotones);

        botones.forEach((boton) => {
            const accion = boton.dataset.accion;
            if (!ACCIONES_VALIDAS.has(accion)) {
                return;
            }

            const presionar = (evento) => {
                evento.preventDefault();
                this.#estado[accion] = true;

                if (typeof boton.setPointerCapture === 'function') {
                    try {
                        boton.setPointerCapture(evento.pointerId);
                    } catch {
                        // Si el puntero ya no está activo, seguimos igual.
                    }
                }
            };

            const soltar = (evento) => {
                evento.preventDefault();
                this.#estado[accion] = false;
            };

            boton.addEventListener('pointerdown', presionar, { signal });
            boton.addEventListener('pointerup', soltar, { signal });
            boton.addEventListener('pointercancel', soltar, { signal });
            boton.addEventListener('pointerleave', soltar, { signal });
            boton.addEventListener('lostpointercapture', soltar, { signal });
            boton.addEventListener('contextmenu', (evento) => {
                evento.preventDefault();
            }, { signal });
        });

        // Si la ventana pierde el foco, liberamos todos los botones.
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
