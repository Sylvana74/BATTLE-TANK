import { CanalP2P } from './canalP2P.js';
import { obtenerSesion } from './sesionRed.js';
import { TIPOS_MENSAJE, crearMensaje } from './protocoloRed.js';
import { tipoDeCodigo } from './senalizacion.js';

/**
 * Estados de la sala online.
 *
 * inactiva → generando → oferta-lista → esperando-conexion → conectada
 * (desconectada o error en cualquier momento; reconectar vuelve a inactiva)
 */
export const ESTADOS_SALA = Object.freeze({
    INACTIVA: 'inactiva',
    GENERANDO: 'generando',
    OFERTA_LISTA: 'oferta-lista',
    ESPERANDO_CONEXION: 'esperando-conexion',
    CONECTADA: 'conectada',
    DESCONECTADA: 'desconectada',
    ERROR: 'error'
});

const INTERVALO_PING = 1;
const MENSAJE_INICIAL = 'Elegí un rol: creá una sala o unite con un código.';

/**
 * Sala online P2P.
 *
 * Orquesta el handshake manual de WebRTC (oferta → respuesta) y expone un
 * estado observable para la interfaz. No toca el DOM: la vista se registra
 * con `registrarVista` y recibe una foto del estado en cada cambio.
 *
 * El canal se guarda también en `sesionRed` para que sobreviva al reinicio de
 * escena entre el menú y la partida.
 */
export class SalaSesion {
    #crearCanal;
    #canal;
    #estado;
    #rol;
    #oferta;
    #respuesta;
    #nivelId;
    #mensaje;
    #latencia;
    #tiempoPing;
    #vista;
    #alPartida;

    /**
     * @param {{crearCanal?: (acciones: object) => object}} opciones
     *   `crearCanal` permite inyectar un canal falso en las pruebas.
     */
    constructor({ crearCanal = null } = {}) {
        this.#crearCanal = crearCanal;
        this.#canal = null;
        this.#estado = ESTADOS_SALA.INACTIVA;
        this.#rol = null;
        this.#oferta = '';
        this.#respuesta = '';
        this.#nivelId = null;
        this.#mensaje = MENSAJE_INICIAL;
        this.#latencia = 0;
        this.#tiempoPing = 0;
        this.#vista = null;
        this.#alPartida = null;
    }

    get estado() {
        return this.#estado;
    }

    get rol() {
        return this.#rol;
    }

    get latencia() {
        return this.#latencia;
    }

    /** Foto inmutable del estado para la vista. */
    get vista() {
        return {
            estado: this.#estado,
            rol: this.#rol,
            oferta: this.#oferta,
            respuesta: this.#respuesta,
            nivelId: this.#nivelId,
            mensaje: this.#mensaje,
            latencia: this.#latencia
        };
    }

    /**
     * Registra la vista activa (la escena la libera al apagarse).
     * @param {(vista: object) => void} vista
     */
    registrarVista(vista) {
        this.#vista = typeof vista === 'function' ? vista : null;
    }

    /** Libera la vista solo si sigue siendo la misma. */
    quitarVista(vista = null) {
        if (vista === null || this.#vista === vista) {
            this.#vista = null;
        }
    }

    /**
     * Registra el manejador que arranca la partida cuando llega el mensaje
     * `hola` (lado invitado).
     * @param {(nivelId: string) => void} manejador
     */
    registrarPartida(manejador) {
        this.#alPartida = typeof manejador === 'function' ? manejador : null;
    }

    /** Libera el manejador de partida solo si sigue siendo el mismo. */
    quitarPartida(manejador = null) {
        if (manejador === null || this.#alPartida === manejador) {
            this.#alPartida = null;
        }
    }

    /**
     * Crea la oferta (lado anfitrión).
     * @returns {Promise<boolean>} true si quedó lista para compartir
     */
    async crearSala() {
        this.#reiniciar();

        if (!this.#crearCanal) {
            this.#fallar('La conexión P2P no está disponible en este navegador.');
            return false;
        }

        this.#rol = 'host';
        this.#estado = ESTADOS_SALA.GENERANDO;
        this.#mensaje = 'Generando la oferta…';
        this.#emitir();

        try {
            const canal = this.#crearCanal(this.#acciones());
            this.#canal = canal;
            obtenerSesion().canal = canal;
            obtenerSesion().rol = 'host';

            this.#oferta = await canal.crearOferta();
            if (!this.#oferta) {
                throw new Error('No se pudo generar la oferta');
            }

            this.#estado = ESTADOS_SALA.OFERTA_LISTA;
            this.#mensaje = 'Copiá la oferta y pasásela al invitado. Después pegá su respuesta.';
            return true;
        } catch {
            this.#cerrarCanal();
            this.#fallar('No se pudo generar la oferta. Probá de nuevo.');
            return false;
        } finally {
            this.#emitir();
        }
    }

    /**
     * Acepta una oferta y genera la respuesta (lado invitado).
     * @param {string} codigoOferta
     * @returns {Promise<boolean>}
     */
    async unirse(codigoOferta) {
        this.#reiniciar();

        if (tipoDeCodigo(codigoOferta) !== 'offer') {
            this.#fallar('El código pegado no es una oferta válida.');
            return false;
        }

        if (!this.#crearCanal) {
            this.#fallar('La conexión P2P no está disponible en este navegador.');
            return false;
        }

        this.#rol = 'invitado';
        this.#estado = ESTADOS_SALA.GENERANDO;
        this.#mensaje = 'Generando la respuesta…';
        this.#emitir();

        try {
            const canal = this.#crearCanal(this.#acciones());
            this.#canal = canal;
            obtenerSesion().canal = canal;
            obtenerSesion().rol = 'invitado';

            this.#respuesta = await canal.aceptarOferta(codigoOferta);
            if (!this.#respuesta) {
                throw new Error('No se pudo generar la respuesta');
            }

            this.#estado = ESTADOS_SALA.ESPERANDO_CONEXION;
            this.#mensaje = 'Devolvele la respuesta al anfitrión y esperá a que conecte.';
            return true;
        } catch {
            this.#cerrarCanal();
            this.#fallar('No se pudo procesar la oferta. Revisá el código y probá de nuevo.');
            return false;
        } finally {
            this.#emitir();
        }
    }

    /**
     * Completa la conexión en el anfitrión con la respuesta del invitado.
     * @param {string} codigoRespuesta
     * @returns {Promise<boolean>}
     */
    async conectar(codigoRespuesta) {
        if (!this.#canal || this.#rol !== 'host') {
            this.#fallar('Primero generá una oferta como anfitrión.');
            return false;
        }

        if (tipoDeCodigo(codigoRespuesta) !== 'answer') {
            this.#fallar('El código pegado no es una respuesta válida.');
            return false;
        }

        try {
            await this.#canal.aceptarRespuesta(codigoRespuesta);
            this.#estado = ESTADOS_SALA.ESPERANDO_CONEXION;
            this.#mensaje = 'Conectando con el invitado…';
            this.#emitir();
            return true;
        } catch {
            this.#fallar('No se pudo conectar con esa respuesta. Probá de nuevo.');
            return false;
        }
    }

    /**
     * Avisa al invitado el nivel elegido y deja la partida lista para arrancar
     * (lado anfitrión).
     * @param {string} nivelId
     * @returns {boolean}
     */
    iniciarPartida(nivelId) {
        if (this.#estado !== ESTADOS_SALA.CONECTADA || this.#rol !== 'host' || !this.#canal) {
            return false;
        }

        const enviado = this.#canal.enviar(crearMensaje(TIPOS_MENSAJE.HOLA, {
            nivel: typeof nivelId === 'string' ? nivelId : null
        }));

        if (!enviado) {
            this.#mensaje = 'No se pudo avisar al invitado. Probá reconectar.';
            this.#emitir();
            return false;
        }

        this.#nivelId = nivelId;
        obtenerSesion().nivelId = nivelId;
        this.#mensaje = '¡Partida iniciada!';
        this.#emitir();
        return true;
    }

    /** Cierra el canal actual y vuelve al estado inicial para un nuevo handshake. */
    reconectar() {
        this.#reiniciar();
        this.#mensaje = 'Sesión cerrada. Generá una oferta nueva o unite con un código nuevo.';
        this.#emitir();
    }

    /** Cierra el canal y deja la sala inactiva (al volver al menú). */
    cerrar() {
        this.#reiniciar();
        this.#emitir();
    }

    /**
     * Avanza el temporizador de ping mientras hay conexión.
     * @param {number} dt segundos
     */
    tick(dt) {
        if (this.#estado !== ESTADOS_SALA.CONECTADA || !this.#canal) {
            return;
        }

        this.#tiempoPing += Number.isFinite(dt) ? dt : 0;
        if (this.#tiempoPing < INTERVALO_PING) {
            return;
        }

        this.#tiempoPing = 0;
        this.#canal.enviar(crearMensaje(TIPOS_MENSAJE.PING, { t: Date.now() }));
    }

    #acciones() {
        return {
            alConectar: () => {
                this.#estado = ESTADOS_SALA.CONECTADA;
                this.#mensaje = this.#rol === 'host'
                    ? '¡Conectados! Elegí el mapa y arrancá la partida.'
                    : '¡Conectados! Esperando a que el anfitrión arranque…';
                this.#emitir();
            },
            alDesconectar: () => {
                if (this.#estado === ESTADOS_SALA.INACTIVA) {
                    return;
                }
                this.#estado = ESTADOS_SALA.DESCONECTADA;
                this.#mensaje = 'Se perdió la conexión. Usá "Reconectar" para armar una sesión nueva.';
                this.#emitir();
            },
            alRecibir: (mensaje) => this.#recibir(mensaje)
        };
    }

    #recibir(mensaje) {
        if (!mensaje || typeof mensaje.tipo !== 'string') {
            return;
        }

        switch (mensaje.tipo) {
            case TIPOS_MENSAJE.PONG:
                if (Number.isFinite(mensaje.t)) {
                    this.#latencia = Math.max(0, Date.now() - mensaje.t);
                    this.#emitir();
                }
                break;
            case TIPOS_MENSAJE.PING:
                this.#canal?.enviar(crearMensaje(TIPOS_MENSAJE.PONG, { t: mensaje.t }));
                break;
            case TIPOS_MENSAJE.HOLA:
                if (typeof mensaje.nivel === 'string') {
                    this.#nivelId = mensaje.nivel;
                    obtenerSesion().nivelId = mensaje.nivel;
                }
                this.#alPartida?.(this.#nivelId);
                break;
            default:
                break;
        }
    }

    #reiniciar() {
        this.#cerrarCanal();
        this.#estado = ESTADOS_SALA.INACTIVA;
        this.#rol = null;
        this.#oferta = '';
        this.#respuesta = '';
        this.#nivelId = null;
        this.#mensaje = MENSAJE_INICIAL;
        this.#latencia = 0;
        this.#tiempoPing = 0;
    }

    #cerrarCanal() {
        const canal = this.#canal;
        this.#canal = null;

        try {
            canal?.cerrar();
        } catch {
            // El canal ya estaba cerrado.
        }

        const sesion = obtenerSesion();
        if (!canal || sesion.canal === canal) {
            sesion.canal = null;
            sesion.rol = null;
            sesion.nivelId = null;
        }
    }

    #fallar(mensaje) {
        this.#estado = ESTADOS_SALA.ERROR;
        this.#mensaje = mensaje;
        this.#emitir();
    }

    #emitir() {
        this.#vista?.(this.vista);
    }
}

let salaUnica = null;

/** Sala compartida entre reinicios de escena (igual que la sesión de red). */
export function obtenerSalaOnline() {
    if (!salaUnica) {
        salaUnica = new SalaSesion({
            crearCanal: (acciones) => new CanalP2P(acciones)
        });
    }
    return salaUnica;
}
