import { CanalP2P } from './canalP2P.js';
import { obtenerSesion } from './sesionRed.js';
import { TIPOS_MENSAJE, crearMensaje, esVersionCompatible } from './protocoloRed.js';
import { tipoDeCodigo } from './senalizacion.js';
import { traducir } from '../../i18n/idioma.js';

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
const CLAVE_MENSAJE_INICIAL = 'sala.mensajes.inicial';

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
    #mensajeClave;
    #mensajeParams;
    #traductor;
    #latencia;
    #tiempoPing;
    #vista;
    #alPartida;

    /**
     * @param {{crearCanal?: (acciones: object) => object, traductor?: (clave: string, params: object) => string}} opciones
     *   `crearCanal` permite inyectar un canal falso en las pruebas.
     *   `traductor` permite inyectar el idioma; por defecto se muestra en español.
     */
    constructor({ crearCanal = null, traductor = null } = {}) {
        this.#crearCanal = crearCanal;
        this.#traductor = typeof traductor === 'function'
            ? traductor
            : (clave, params) => traducir(clave, 'es', params);
        this.#canal = null;
        this.#estado = ESTADOS_SALA.INACTIVA;
        this.#rol = null;
        this.#oferta = '';
        this.#respuesta = '';
        this.#nivelId = null;
        this.#mensajeClave = CLAVE_MENSAJE_INICIAL;
        this.#mensajeParams = {};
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
        const mensajeParams = { ...this.#mensajeParams };
        return {
            estado: this.#estado,
            rol: this.#rol,
            oferta: this.#oferta,
            respuesta: this.#respuesta,
            nivelId: this.#nivelId,
            mensajeClave: this.#mensajeClave,
            mensajeParams,
            mensaje: this.#traducirMensaje(this.#mensajeClave, mensajeParams),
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
            this.#fallar('sala.mensajes.sinP2P');
            return false;
        }

        this.#rol = 'host';
        this.#estado = ESTADOS_SALA.GENERANDO;
        this.#establecerMensaje('sala.mensajes.generandoOferta');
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
            this.#establecerMensaje('sala.mensajes.ofertaLista');
            return true;
        } catch {
            this.#cerrarCanal();
            this.#fallar('sala.mensajes.errorGenerarOferta');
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
            this.#fallar('sala.mensajes.ofertaInvalida');
            return false;
        }

        if (!this.#crearCanal) {
            this.#fallar('sala.mensajes.sinP2P');
            return false;
        }

        this.#rol = 'invitado';
        this.#estado = ESTADOS_SALA.GENERANDO;
        this.#establecerMensaje('sala.mensajes.generandoRespuesta');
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
            this.#establecerMensaje('sala.mensajes.respuestaLista');
            return true;
        } catch {
            this.#cerrarCanal();
            this.#fallar('sala.mensajes.errorProcesarOferta');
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
            this.#fallar('sala.mensajes.requiereOferta');
            return false;
        }

        if (tipoDeCodigo(codigoRespuesta) !== 'answer') {
            this.#fallar('sala.mensajes.respuestaInvalida');
            return false;
        }

        try {
            await this.#canal.aceptarRespuesta(codigoRespuesta);
            this.#estado = ESTADOS_SALA.ESPERANDO_CONEXION;
            this.#establecerMensaje('sala.mensajes.conectandoInvitado');
            this.#emitir();
            return true;
        } catch {
            this.#fallar('sala.mensajes.errorConectar');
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
            this.#establecerMensaje('sala.mensajes.errorAvisarInvitado');
            this.#emitir();
            return false;
        }

        this.#nivelId = nivelId;
        obtenerSesion().nivelId = nivelId;
        this.#establecerMensaje('sala.mensajes.partidaIniciada');
        this.#emitir();
        return true;
    }

    /** Cierra el canal actual y vuelve al estado inicial para un nuevo handshake. */
    reconectar() {
        this.#reiniciar();
        this.#establecerMensaje('sala.mensajes.sesionCerrada');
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
                this.#establecerMensaje(this.#rol === 'host'
                    ? 'sala.mensajes.conectadosHost'
                    : 'sala.mensajes.conectadosInvitado');
                this.#emitir();
            },
            alDesconectar: () => {
                if (this.#estado === ESTADOS_SALA.INACTIVA) {
                    return;
                }
                this.#estado = ESTADOS_SALA.DESCONECTADA;
                this.#establecerMensaje('sala.mensajes.desconectado');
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
                if (!esVersionCompatible(mensaje)) {
                    this.#fallar('sala.mensajes.versionIncompatible');
                    return;
                }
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
        this.#establecerMensaje(CLAVE_MENSAJE_INICIAL);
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

    #fallar(clave, params = {}) {
        this.#estado = ESTADOS_SALA.ERROR;
        this.#establecerMensaje(clave, params);
        this.#emitir();
    }

    #establecerMensaje(clave, params = {}) {
        this.#mensajeClave = clave;
        this.#mensajeParams = params && typeof params === 'object' ? { ...params } : {};
    }

    #traducirMensaje(clave, params) {
        try {
            return this.#traductor(clave, params);
        } catch {
            return traducir(clave, 'es', params);
        }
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
