/** Zona muerta por defecto: debajo de este valor el joystick se considera quieto. */
export const ZONA_MUERTA_JOYSTICK = 0.18;

/** Zona muerta del giro: más exigente que la del avance para evitar curvas sin querer. */
export const ZONA_GIRO_JOYSTICK = 0.4;

/** Cuánto tiene que dominar el eje lateral sobre el vertical para girar. */
export const RELACION_GIRO_JOYSTICK = 0.75;

/** Factor de suavizado del vector (más bajo = más estable, más latencia). */
export const SUAVIZADO_JOYSTICK = 0.35;

/**
 * Vector de un joystick en reposo.
 * @returns {{x: number, y: number, activo: boolean}}
 */
export function vectorVacio() {
    return { x: 0, y: 0, activo: false };
}

/**
 * Normaliza el desplazamiento de un joystick: aplica la zona muerta y limita
 * la magnitud a 1 para que una perilla arrastrada de más no acelere de más.
 * @param {number} x desplazamiento horizontal (-1 a 1)
 * @param {number} y desplazamiento vertical (-1 a 1, negativo = arriba)
 * @param {number} zonaMuerta
 * @returns {{x: number, y: number, activo: boolean}}
 */
export function normalizarVector(x, y, zonaMuerta = ZONA_MUERTA_JOYSTICK) {
    const valorX = Number.isFinite(x) ? x : 0;
    const valorY = Number.isFinite(y) ? y : 0;
    const magnitud = Math.hypot(valorX, valorY);

    if (magnitud < zonaMuerta) {
        return vectorVacio();
    }

    const escala = magnitud > 1 ? 1 / magnitud : 1;
    return {
        x: valorX * escala,
        y: valorY * escala,
        activo: true
    };
}

/**
 * Suaviza el vector del joystick para filtrar el temblor del dedo.
 *
 * Si el vector nuevo está en reposo se corta en seco (soltar debe frenar ya),
 * y si el anterior estaba en reposo se arranca en seco (respuesta inmediata).
 *
 * @param {{x: number, y: number, activo: boolean}} anterior
 * @param {{x: number, y: number, activo: boolean}} nuevo
 * @param {number} factor 0..1 (más alto = sigue más rápido al dedo)
 * @returns {{x: number, y: number, activo: boolean}}
 */
export function suavizarVector(anterior, nuevo, factor = SUAVIZADO_JOYSTICK) {
    if (!nuevo?.activo || !anterior?.activo) {
        return nuevo?.activo ? { ...nuevo } : vectorVacio();
    }

    const peso = Math.min(1, Math.max(0, Number.isFinite(factor) ? factor : SUAVIZADO_JOYSTICK));
    const x = anterior.x + (nuevo.x - anterior.x) * peso;
    const y = anterior.y + (nuevo.y - anterior.y) * peso;

    return { x, y, activo: true };
}

/**
 * Traduce el vector del joystick de movimiento a las acciones del tanque.
 *
 * Eje Y: adelante/atrás. Eje X: giro del casco, pero solo cuando el desvío
 * lateral supera la zona de giro y domina sobre el vertical. Así se puede ir
 * en línea recta sin curvas accidentales, y girar sí requiere una intención.
 *
 * @param {{x?: number, y?: number}|null|undefined} vector
 * @param {{zonaMuerta?: number, zonaGiro?: number, relacionGiro?: number}} opciones
 * @returns {{adelante: boolean, atras: boolean, girarIzquierda: boolean, girarDerecha: boolean}}
 */
export function accionesDesdeVector(vector, {
    zonaMuerta = ZONA_MUERTA_JOYSTICK,
    zonaGiro = ZONA_GIRO_JOYSTICK,
    relacionGiro = RELACION_GIRO_JOYSTICK
} = {}) {
    const acciones = {
        adelante: false,
        atras: false,
        girarIzquierda: false,
        girarDerecha: false
    };

    const normalizado = normalizarVector(vector?.x ?? 0, vector?.y ?? 0, zonaMuerta);
    if (!normalizado.activo) {
        return acciones;
    }

    if (normalizado.y < -zonaMuerta) {
        acciones.adelante = true;
    }
    if (normalizado.y > zonaMuerta) {
        acciones.atras = true;
    }

    const lateral = Math.abs(normalizado.x);
    const vertical = Math.abs(normalizado.y);
    if (lateral > zonaGiro && lateral > vertical * relacionGiro) {
        if (normalizado.x < 0) {
            acciones.girarIzquierda = true;
        } else {
            acciones.girarDerecha = true;
        }
    }

    return acciones;
}

/**
 * Joystick táctil sobre un elemento HTML.
 *
 * Usa Pointer Events (funciona con dedo, mouse o lápiz), captura el puntero y
 * mueve la perilla dentro de la base. No conoce el juego: solo devuelve un
 * vector normalizado que el controlador interpreta.
 */
export class JoystickTactil {
    #elemento;
    #perilla;
    #controlador;
    #puntero;
    #centro;
    #radio;
    #vector;
    #zonaMuerta;
    #factorSuavizado;

    /**
     * @param {HTMLElement} elemento contenedor del joystick
     * @param {{zonaMuerta?: number, suavizado?: number}} opciones
     */
    constructor(elemento, {
        zonaMuerta = ZONA_MUERTA_JOYSTICK,
        suavizado = SUAVIZADO_JOYSTICK
    } = {}) {
        if (!elemento) {
            throw new Error('JoystickTactil necesita un elemento');
        }

        this.#elemento = elemento;
        this.#perilla = elemento.querySelector('.joystick-perilla');
        this.#controlador = new AbortController();
        this.#puntero = null;
        this.#centro = { x: 0, y: 0 };
        this.#radio = 1;
        this.#vector = vectorVacio();
        this.#zonaMuerta = zonaMuerta;
        this.#factorSuavizado = suavizado;

        this.#vincularEventos();
    }

    /** @returns {{x: number, y: number, activo: boolean}} */
    obtenerVector() {
        return { ...this.#vector };
    }

    #vincularEventos() {
        const { signal } = this.#controlador;
        const elemento = this.#elemento;

        elemento.addEventListener('pointerdown', (evento) => {
            evento.preventDefault();

            const rect = elemento.getBoundingClientRect();
            this.#centro = {
                x: rect.left + rect.width / 2,
                y: rect.top + rect.height / 2
            };
            // La perilla recorre como máximo el 30% del ancho de la base.
            this.#radio = Math.max(1, rect.width * 0.3);
            this.#puntero = evento.pointerId;
            elemento.classList.add('activo');

            try {
                elemento.setPointerCapture(evento.pointerId);
            } catch {
                // Si el puntero ya no está activo seguimos igual.
            }

            this.#mover(evento.clientX, evento.clientY);
        }, { signal });

        elemento.addEventListener('pointermove', (evento) => {
            if (this.#puntero !== evento.pointerId) {
                return;
            }
            evento.preventDefault();
            this.#mover(evento.clientX, evento.clientY);
        }, { signal });

        const soltar = (evento) => {
            if (this.#puntero !== evento.pointerId) {
                return;
            }
            this.#reiniciar();
        };

        elemento.addEventListener('pointerup', soltar, { signal });
        elemento.addEventListener('pointercancel', soltar, { signal });
        elemento.addEventListener('lostpointercapture', soltar, { signal });

        window.addEventListener('blur', () => this.#reiniciar(), { signal });
        document.addEventListener('visibilitychange', () => {
            if (document.hidden) {
                this.#reiniciar();
            }
        }, { signal });
    }

    #mover(clienteX, clienteY) {
        const dx = (clienteX - this.#centro.x) / this.#radio;
        const dy = (clienteY - this.#centro.y) / this.#radio;

        const crudo = normalizarVector(dx, dy, this.#zonaMuerta);
        this.#vector = suavizarVector(this.#vector, crudo, this.#factorSuavizado);

        if (this.#perilla) {
            const desplazamientoX = (this.#vector.x * this.#radio).toFixed(1);
            const desplazamientoY = (this.#vector.y * this.#radio).toFixed(1);
            this.#perilla.style.transform =
                `translate(calc(-50% + ${desplazamientoX}px), calc(-50% + ${desplazamientoY}px))`;
        }
    }

    #reiniciar() {
        this.#puntero = null;
        this.#vector = vectorVacio();
        this.#elemento.classList.remove('activo');

        if (this.#perilla) {
            this.#perilla.style.transform = 'translate(-50%, -50%)';
        }
    }

    destruir() {
        this.#reiniciar();
        this.#controlador.abort();
    }
}
