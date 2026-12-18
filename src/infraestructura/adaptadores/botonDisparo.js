export class BotonDisparo {
    #elemento;
    #pulsador;
    #controlador;
    #puntero;

    constructor(elemento, pulsador) {
        if (!elemento || !pulsador) {
            throw new Error('BotonDisparo necesita un elemento y un pulsador');
        }
        this.#elemento = elemento;
        this.#pulsador = pulsador;
        this.#controlador = new AbortController();
        this.#puntero = null;
        this.#vincularEventos();
    }

    #vincularEventos() {
        const { signal } = this.#controlador;
        const elemento = this.#elemento;

        elemento.addEventListener('pointerdown', (evento) => {
            evento.preventDefault();
            this.#puntero = evento.pointerId;
            try {
                elemento.setPointerCapture(evento.pointerId);
            } catch {
            }
            elemento.classList.add('activo');
            this.#pulsador.presionar();
        }, { signal });

        const soltar = (evento) => {
            if (this.#puntero !== evento.pointerId) {
                return;
            }
            this.#soltar();
        };

        elemento.addEventListener('pointerup', soltar, { signal });
        elemento.addEventListener('pointercancel', soltar, { signal });
        elemento.addEventListener('lostpointercapture', soltar, { signal });
        elemento.addEventListener('contextmenu', (evento) => evento.preventDefault(), { signal });
        window.addEventListener('blur', () => this.#soltar(), { signal });
    }

    #soltar() {
        this.#puntero = null;
        this.#elemento.classList.remove('activo');
        this.#pulsador.soltar();
    }

    destruir() {
        this.#soltar();
        this.#controlador.abort();
    }
}
