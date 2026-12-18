import {
    anguloHacia,
    diferenciaAngular,
    normalizarAngulo
} from '../../dominio/valor/angulos.js';

export const ZONA_MUERTA_JOYSTICK = 0.15;

export const ZONA_GIRO_JOYSTICK = 0.4;

export const RELACION_GIRO_JOYSTICK = 0.75;

export const SUAVIZADO_JOYSTICK = 0.35;

export const ZONA_MUERTA_APUNTADO = 0.15;

export const UMBRAL_DISPARO_APUNTADO = 0.68;

export const CURVA_APUNTADO = 1.8;

export const GIRO_APUNTADO_MIN = 90;
export const GIRO_APUNTADO_MAX = 540;

export function vectorVacio() {
    return { x: 0, y: 0, activo: false };
}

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

export function normalizarApuntado(x, y, {
    zonaMuerta = ZONA_MUERTA_APUNTADO,
    umbralDisparo = UMBRAL_DISPARO_APUNTADO,
    curva = CURVA_APUNTADO
} = {}) {
    const valorX = Number.isFinite(x) ? x : 0;
    const valorY = Number.isFinite(y) ? y : 0;
    const magnitudCruda = Math.hypot(valorX, valorY);
    const zona = Number.isFinite(zonaMuerta)
        ? Math.min(0.95, Math.max(0, zonaMuerta))
        : ZONA_MUERTA_APUNTADO;

    if (magnitudCruda === 0 || magnitudCruda < zona) {
        return {
            x: 0,
            y: 0,
            magnitud: 0,
            direccionX: 0,
            direccionY: 0,
            activo: false,
            disparar: false
        };
    }

    const magnitudLimitada = Math.min(1, magnitudCruda);
    const exceso = Math.min(
        1,
        Math.max(0, (magnitudLimitada - zona) / (1 - zona))
    );
    const exponente = Number.isFinite(curva) && curva > 0 ? curva : CURVA_APUNTADO;
    const magnitud = Math.pow(exceso, exponente);
    const direccionX = valorX / magnitudCruda;
    const direccionY = valorY / magnitudCruda;
    const umbral = Number.isFinite(umbralDisparo)
        ? Math.min(1, Math.max(0, umbralDisparo))
        : UMBRAL_DISPARO_APUNTADO;

    return {
        x: direccionX * magnitud,
        y: direccionY * magnitud,
        magnitud,
        direccionX,
        direccionY,
        activo: true,
        disparar: magnitudCruda >= umbral
    };
}

export function avanzarAnguloApuntado(actual, objetivo, intensidad, dt, {
    giroMin = GIRO_APUNTADO_MIN,
    giroMax = GIRO_APUNTADO_MAX
} = {}) {
    if (!Number.isFinite(actual)) {
        return normalizarAngulo(objetivo);
    }
    if (!Number.isFinite(objetivo)) {
        return normalizarAngulo(actual);
    }
    if (!Number.isFinite(dt) || dt <= 0) {
        return normalizarAngulo(actual);
    }

    const fuerza = Math.min(
        1,
        Math.max(0, Number.isFinite(intensidad) ? intensidad : 0)
    );
    const minimo = Number.isFinite(giroMin) && giroMin >= 0
        ? giroMin
        : GIRO_APUNTADO_MIN;
    const maximo = Number.isFinite(giroMax) && giroMax >= minimo
        ? giroMax
        : Math.max(minimo, GIRO_APUNTADO_MAX);
    const velocidad = minimo + (maximo - minimo) * fuerza;
    const diferencia = diferenciaAngular(actual, objetivo);
    const paso = velocidad * Math.min(dt, 0.1);

    if (Math.abs(diferencia) <= paso) {
        return normalizarAngulo(objetivo);
    }

    return normalizarAngulo(actual + Math.sign(diferencia) * paso);
}

export function suavizarVector(anterior, nuevo, factor = SUAVIZADO_JOYSTICK) {
    if (!nuevo?.activo || !anterior?.activo) {
        return nuevo?.activo ? { ...nuevo } : vectorVacio();
    }

    const peso = Math.min(1, Math.max(0, Number.isFinite(factor) ? factor : SUAVIZADO_JOYSTICK));
    const x = anterior.x + (nuevo.x - anterior.x) * peso;
    const y = anterior.y + (nuevo.y - anterior.y) * peso;

    return { x, y, activo: true };
}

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

export function movimientoDesdeVector(vector, {
    zonaMuerta = ZONA_MUERTA_JOYSTICK
} = {}) {
    const normalizado = normalizarVector(vector?.x ?? 0, vector?.y ?? 0, zonaMuerta);
    if (!normalizado.activo) {
        return { activo: false, direccion: null, intensidad: 0 };
    }

    const direccion = anguloHacia(0, 0, normalizado.x, normalizado.y);
    return {
        activo: true,
        direccion,
        intensidad: Math.min(1, Math.hypot(normalizado.x, normalizado.y))
    };
}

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
    #apuntado;
    #curva;
    #umbralDisparo;
    #dispara;

    constructor(elemento, {
        apuntado = false,
        dispara = true,
        zonaMuerta = apuntado ? ZONA_MUERTA_APUNTADO : ZONA_MUERTA_JOYSTICK,
        suavizado = SUAVIZADO_JOYSTICK,
        curva = CURVA_APUNTADO,
        umbralDisparo = UMBRAL_DISPARO_APUNTADO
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
        this.#apuntado = apuntado;
        this.#curva = curva;
        this.#umbralDisparo = umbralDisparo;
        this.#dispara = dispara;

        this.#vincularEventos();
    }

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

            this.#radio = Math.max(1, rect.width * 0.3);
            this.#puntero = evento.pointerId;
            elemento.classList.add('activo');

            try {
                elemento.setPointerCapture(evento.pointerId);
            } catch {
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

        if (this.#apuntado) {
            const apuntado = normalizarApuntado(dx, dy, {
                zonaMuerta: this.#zonaMuerta,
                umbralDisparo: this.#umbralDisparo,
                curva: this.#curva
            });
            if (!this.#dispara) {
                apuntado.disparar = false;
            }
            this.#vector = apuntado;
            this.#elemento.classList.toggle('disparando', apuntado.disparar);
        } else {
            const crudo = normalizarVector(dx, dy, this.#zonaMuerta);
            this.#vector = suavizarVector(this.#vector, crudo, this.#factorSuavizado);
        }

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
        this.#elemento.classList.remove('disparando');

        if (this.#perilla) {
            this.#perilla.style.transform = 'translate(-50%, -50%)';
        }
    }

    destruir() {
        this.#reiniciar();
        this.#controlador.abort();
    }
}
