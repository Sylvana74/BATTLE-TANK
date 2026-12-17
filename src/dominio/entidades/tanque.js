import { anguloHacia, diferenciaAngular, normalizarAngulo } from '../valor/angulos.js';
import { Arma } from '../valor/arma.js';

/** Segundos que dura la marca de impacto reciente usada por la IA. */
export const DURACION_IMPACTO_RECIENTE = 1;

/**
 * Entidad de dominio: Tanque.
 *
 * El casco y la torreta tienen ángulos independientes. El casco se mueve con
 * inercia (aceleración, desaceleración y fricción), mientras la torreta persigue
 * un punto del mundo fijado por el jugador.
 *
 * No depende de Phaser, del DOM ni de temporizadores globales: recibe dt en
 * segundos y un objeto de entrada. Eso permite probarlo de forma determinista.
 */
export class Tanque {
    #x;
    #y;
    #anguloCasco;
    #anguloTorreta;
    #velocidad;
    #radio;
    #limites;
    #objetivoMundo;
    #aceleracion;
    #aceleracionReversa;
    #desaceleracion;
    #velocidadMaxima;
    #velocidadMaximaReversa;
    #giroCasco;
    #giroTorreta;
    #id;
    #arma;
    #vidaMaxima;
    #vidaActual;
    #blindaje;
    #escudoRestante;
    #impulsoVelocidad;
    #tiempoImpacto;

    constructor({
        x = 0,
        y = 0,
        anguloCasco = 0,
        anguloTorreta = 0,
        radio = 30,
        limites = null,
        aceleracion = 260,
        aceleracionReversa = 180,
        desaceleracion = 320,
        velocidadMaxima = 180,
        velocidadMaximaReversa = 110,
        giroCasco = 150,
        giroTorreta = 480,
        id = 'jugador',
        arma = null,
        vidaMaxima = 100,
        blindaje = 0
    } = {}) {
        this.#x = numeroFinito(x, 0);
        this.#y = numeroFinito(y, 0);
        this.#anguloCasco = normalizarAngulo(numeroFinito(anguloCasco, 0));
        this.#anguloTorreta = normalizarAngulo(numeroFinito(anguloTorreta, 0));
        this.#velocidad = 0;
        this.#radio = numeroPositivo(radio, 30);
        this.#limites = limitesValidos(limites);
        this.#objetivoMundo = null;
        this.#id = typeof id === 'string' && id ? id : 'jugador';
        this.#arma = arma instanceof Arma ? arma : new Arma();
        this.#vidaMaxima = numeroPositivo(vidaMaxima, 100);
        this.#vidaActual = this.#vidaMaxima;
        this.#blindaje = Number.isFinite(blindaje) && blindaje > 0 ? blindaje : 0;
        this.#escudoRestante = 0;
        this.#impulsoVelocidad = null;
        this.#tiempoImpacto = 0;

        this.#aceleracion = numeroPositivo(aceleracion, 260);
        this.#aceleracionReversa = numeroPositivo(aceleracionReversa, 180);
        this.#desaceleracion = numeroPositivo(desaceleracion, 320);
        this.#velocidadMaxima = numeroPositivo(velocidadMaxima, 180);
        this.#velocidadMaximaReversa = numeroPositivo(velocidadMaximaReversa, 110);
        this.#giroCasco = numeroPositivo(giroCasco, 150);
        this.#giroTorreta = numeroPositivo(giroTorreta, 480);
    }

    get x() { return this.#x; }
    get y() { return this.#y; }
    get anguloCasco() { return this.#anguloCasco; }
    get anguloTorreta() { return this.#anguloTorreta; }
    get velocidad() { return this.#velocidad; }
    get radio() { return this.#radio; }
    get id() { return this.#id; }
    get arma() { return this.#arma; }
    get vidaActual() { return this.#vidaActual; }
    get vidaMaxima() { return this.#vidaMaxima; }
    get porcentajeVida() { return this.#vidaActual / this.#vidaMaxima; }
    get blindaje() { return this.#blindaje; }
    get velocidadMaxima() { return this.#velocidadMaxima; }
    get estaDestruido() { return this.#vidaActual <= 0; }
    get estaEnMovimiento() { return Math.abs(this.#velocidad) > 0.5; }
    get escudoActivo() { return this.#escudoRestante > 0; }
    get segundosEscudo() { return this.#escudoRestante; }
    get impulsoVelocidadActivo() { return Boolean(this.#impulsoVelocidad); }
    get segundosImpulsoVelocidad() {
        return this.#impulsoVelocidad ? this.#impulsoVelocidad.restante : 0;
    }
    /** true durante un instante después de recibir daño efectivo. */
    get impactoReciente() { return this.#tiempoImpacto > 0; }

    /**
     * Activa un escudo temporal que anula el daño.
     * @param {number} segundos
     */
    activarEscudo(segundos = 2) {
        if (!Number.isFinite(segundos) || segundos <= 0) {
            return;
        }
        this.#escudoRestante = Math.max(this.#escudoRestante, segundos);
    }

    /**
     * Aplica un impulso temporal de velocidad al movimiento.
     * @param {number} factor
     * @param {number} duracion segundos
     */
    aplicarImpulsoVelocidad(factor = 1.5, duracion = 5) {
        if (!Number.isFinite(factor) || factor <= 1) {
            return;
        }
        if (!Number.isFinite(duracion) || duracion <= 0) {
            return;
        }
        this.#impulsoVelocidad = { factor, restante: duracion };
    }

    /**
     * Recupera vida sin superar el máximo.
     * @param {number} cantidad
     * @returns {number} vida efectivamente recuperada
     */
    curar(cantidad) {
        if (!Number.isFinite(cantidad) || cantidad <= 0 || this.#vidaActual <= 0) {
            return 0;
        }

        const disponible = this.#vidaMaxima - this.#vidaActual;
        const curada = Math.min(disponible, cantidad);
        this.#vidaActual += curada;
        return curada;
    }

    /**
     * Fija la vida al valor indicado (réplica de red) sin tocar posición,
     * ángulos ni velocidad. No revive: con 0 el tanque queda destruido.
     * @param {number} cantidad
     * @returns {number} variación aplicada
     */
    ajustarVida(cantidad) {
        if (!Number.isFinite(cantidad)) {
            return 0;
        }

        const anterior = this.#vidaActual;
        this.#vidaActual = Math.min(this.#vidaMaxima, Math.max(0, cantidad));

        if (this.#vidaActual <= 0) {
            this.#velocidad = 0;
        }

        return this.#vidaActual - anterior;
    }

    /**
     * Copia un estado externo (réplica de red) sin simular física.
     * @param {{x?: number, y?: number, anguloCasco?: number, anguloTorreta?: number, vidaActual?: number}} datos
     */
    sincronizar(datos = {}) {
        const estado = datos && typeof datos === 'object' ? datos : {};

        if (Number.isFinite(estado.x)) { this.#x = estado.x; }
        if (Number.isFinite(estado.y)) { this.#y = estado.y; }
        if (Number.isFinite(estado.anguloCasco)) { this.#anguloCasco = normalizarAngulo(estado.anguloCasco); }
        if (Number.isFinite(estado.anguloTorreta)) { this.#anguloTorreta = normalizarAngulo(estado.anguloTorreta); }
        if (Number.isFinite(estado.vidaActual)) {
            this.#vidaActual = Math.min(this.#vidaMaxima, Math.max(0, estado.vidaActual));
        }

        this.#velocidad = 0;
    }

    /**
     * Devuelve el tanque a la vida completa en una posición (respawn).
     * @param {number} x
     * @param {number} y
     */
    revivir(x, y) {
        this.reposicionar(x, y);
        this.#vidaActual = this.#vidaMaxima;
        this.#velocidad = 0;
        this.#escudoRestante = 0;
        this.#impulsoVelocidad = null;
        this.#tiempoImpacto = 0;
    }

    /**
     * Aplica daño al tanque, descontando el blindaje.
     * @param {number} cantidad
     * @returns {boolean} true si este impacto lo destruyó
     */
    recibirDanio(cantidad) {
        if (this.#escudoRestante > 0) {
            return false;
        }
        if (this.#vidaActual <= 0 || !Number.isFinite(cantidad) || cantidad <= 0) {
            return false;
        }

        // El blindaje reduce el daño, pero nunca lo anula por completo.
        const efectivo = Math.max(1, cantidad - this.#blindaje);
        this.#vidaActual = Math.max(0, this.#vidaActual - efectivo);
        // La IA usa esta marca para desviarse un instante tras recibir fuego.
        this.#tiempoImpacto = DURACION_IMPACTO_RECIENTE;

        if (this.#vidaActual === 0) {
            this.#velocidad = 0;
            return true;
        }

        return false;
    }

    /**
     * Reubica el tanque (por ejemplo, tras resolver una colisión con un muro)
     * respetando los límites del mundo.
     * @param {number} x
     * @param {number} y
     */
    reposicionar(x, y) {
        if (!Number.isFinite(x) || !Number.isFinite(y)) {
            return;
        }

        this.#x = x;
        this.#y = y;
        this.#respetarLimites();
    }

    /** Detiene el tanque de inmediato. */
    detener() {
        this.#velocidad = 0;
    }

    /**
     * Aumenta la velocidad máxima y la aceleración.
     * @param {number} factor multiplicador positivo
     */
    mejorarVelocidad(factor = 1.12) {
        if (!Number.isFinite(factor) || factor <= 0) {
            return;
        }
        this.#velocidadMaxima *= factor;
        this.#aceleracion *= factor;
    }

    /**
     * Aumenta la reducción de daño.
     * @param {number} cantidad
     */
    mejorarBlindaje(cantidad = 5) {
        if (!Number.isFinite(cantidad) || cantidad <= 0) {
            return;
        }
        this.#blindaje += cantidad;
    }

    /**
     * Fija el punto del mundo al que debe apuntar la torreta.
     * La torreta lo persigue con velocidad angular limitada en cada actualización.
     */
    apuntarA(x, y) {
        if (!Number.isFinite(x) || !Number.isFinite(y)) {
            return;
        }
        this.#objetivoMundo = { x, y };
    }

    /**
     * Avanza la simulación un paso de tiempo.
     *
     * El dt se limita a 0.1 s para evitar saltos grandes cuando la pestaña
     * estuvo en segundo plano. Valores inválidos o no positivos se ignoran.
     */
    actualizar(dt, entrada = {}) {
        if (!Number.isFinite(dt) || dt <= 0 || this.#vidaActual <= 0) {
            return;
        }

        const paso = Math.min(dt, 0.1);
        const estado = entrada || {};
        const adelante = Boolean(estado.adelante);
        const atras = Boolean(estado.atras);
        const girarIzquierda = Boolean(estado.girarIzquierda);
        const girarDerecha = Boolean(estado.girarDerecha);
        const direccion = Number.isFinite(estado.direccion)
            ? normalizarAngulo(estado.direccion)
            : null;
        const intensidad = Number.isFinite(estado.intensidad)
            ? limitar(estado.intensidad, 0, 1)
            : 0;
        const direccional = direccion !== null && intensidad > 0;

        if (direccional) {
            // La velocidad persigue el objetivo proporcional a la inclinación.
            const objetivo = this.#velocidadMaxima * intensidad;
            if (this.#velocidad < objetivo) {
                this.#velocidad = Math.min(
                    objetivo,
                    this.#velocidad + this.#aceleracion * paso
                );
            } else if (this.#velocidad > objetivo) {
                this.#velocidad = Math.max(
                    objetivo,
                    this.#velocidad - this.#desaceleracion * paso
                );
            }
        } else if (adelante && !atras) {
            this.#velocidad += this.#aceleracion * paso;
        } else if (atras && !adelante) {
            this.#velocidad -= this.#aceleracionReversa * paso;
        } else {
            const cambio = this.#desaceleracion * paso;
            if (Math.abs(this.#velocidad) <= cambio) {
                this.#velocidad = 0;
            } else {
                this.#velocidad -= Math.sign(this.#velocidad) * cambio;
            }
        }

        this.#velocidad = limitar(
            this.#velocidad,
            -this.#velocidadMaximaReversa,
            this.#velocidadMaxima
        );

        if (direccional) {
            // El casco gira hacia la dirección del joystick sin invertir marcha.
            const diferencia = diferenciaAngular(this.#anguloCasco, direccion);
            const pasoGiro = this.#giroCasco * paso;
            if (Math.abs(diferencia) <= pasoGiro) {
                this.#anguloCasco = direccion;
            } else {
                this.#anguloCasco = normalizarAngulo(
                    this.#anguloCasco + Math.sign(diferencia) * pasoGiro
                );
            }
        } else {
            // El casco puede pivotar en el lugar, como un tanque real.
            let giro = 0;
            if (girarIzquierda && !girarDerecha) {
                giro -= 1;
            } else if (girarDerecha && !girarIzquierda) {
                giro += 1;
            }
            this.#anguloCasco = normalizarAngulo(
                this.#anguloCasco + giro * this.#giroCasco * paso
            );
        }

        // Movimiento en el plano según la orientación del casco.
        const factorImpulso = this.#impulsoVelocidad ? this.#impulsoVelocidad.factor : 1;
        const radianes = (this.#anguloCasco * Math.PI) / 180;
        this.#x += Math.sin(radianes) * this.#velocidad * paso * factorImpulso;
        this.#y -= Math.cos(radianes) * this.#velocidad * paso * factorImpulso;

        this.#respetarLimites();

        // La torreta persigue el punto del mundo de forma independiente al casco.
        this.#actualizarTorreta(paso);

        // El arma enfría su cooldown con el mismo paso de simulación.
        this.#arma.actualizar(paso);

        // Temporizadores de escudo e impulso.
        if (this.#escudoRestante > 0) {
            this.#escudoRestante = Math.max(0, this.#escudoRestante - paso);
        }
        if (this.#impulsoVelocidad) {
            this.#impulsoVelocidad.restante -= paso;
            if (this.#impulsoVelocidad.restante <= 0) {
                this.#impulsoVelocidad = null;
            }
        }
        if (this.#tiempoImpacto > 0) {
            this.#tiempoImpacto = Math.max(0, this.#tiempoImpacto - paso);
        }
    }

    #respetarLimites() {
        if (!this.#limites) {
            return;
        }

        const minX = this.#radio;
        const maxX = Math.max(minX, this.#limites.ancho - this.#radio);
        const minY = this.#radio;
        const maxY = Math.max(minY, this.#limites.alto - this.#radio);

        if (this.#x < minX) {
            this.#x = minX;
            this.#velocidad = 0;
        } else if (this.#x > maxX) {
            this.#x = maxX;
            this.#velocidad = 0;
        }

        if (this.#y < minY) {
            this.#y = minY;
            this.#velocidad = 0;
        } else if (this.#y > maxY) {
            this.#y = maxY;
            this.#velocidad = 0;
        }
    }

    #actualizarTorreta(paso) {
        if (!this.#objetivoMundo) {
            return;
        }

        const objetivo = anguloHacia(
            this.#x,
            this.#y,
            this.#objetivoMundo.x,
            this.#objetivoMundo.y
        );
        if (objetivo === null) {
            return;
        }

        const diferencia = diferenciaAngular(this.#anguloTorreta, objetivo);
        const pasoMaximo = this.#giroTorreta * paso;

        if (Math.abs(diferencia) <= pasoMaximo) {
            this.#anguloTorreta = normalizarAngulo(objetivo);
            return;
        }

        this.#anguloTorreta = normalizarAngulo(
            this.#anguloTorreta + Math.sign(diferencia) * pasoMaximo
        );
    }
}

function numeroFinito(valor, defecto) {
    return Number.isFinite(valor) ? valor : defecto;
}

function numeroPositivo(valor, defecto) {
    return Number.isFinite(valor) && valor > 0 ? valor : defecto;
}

function limitesValidos(limites) {
    if (!limites) {
        return null;
    }
    const ancho = numeroPositivo(limites.ancho, 0);
    const alto = numeroPositivo(limites.alto, 0);
    if (ancho <= 0 || alto <= 0) {
        return null;
    }
    return { ancho, alto };
}

function limitar(valor, minimo, maximo) {
    return Math.max(minimo, Math.min(maximo, valor));
}
