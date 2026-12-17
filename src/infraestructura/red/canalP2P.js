import {
    codificarDescripcion,
    decodificarDescripcion
} from './senalizacion.js';
import { parsearMensaje, serializarMensaje } from './protocoloRed.js';

const NOMBRE_CANAL = 'battle-tank';
const ESPERA_ICE_MS = 3000;

/**
 * Servidores ICE.
 *
 * Con STUN alcanza para la mayoría de los NAT domésticos. Las redes simétricas
 * (algunas corporativas o móviles) necesitan un TURN de relay: hoy no hay uno
 * configurado, por eso la conexión puede fallar entre esas redes.
 */
const SERVIDORES_ICE = Object.freeze([
    Object.freeze({ urls: 'stun:stun.l.google.com:19302' })
]);

/**
 * Canal de datos WebRTC entre dos jugadores.
 *
 * La señalización es manual (oferta/respuesta como texto copiable), así que
 * funciona en una red local sin depender de servidores externos. Para LAN no
 * hace falta STUN: alcanzan los candidatos de host.
 */
export class CanalP2P {
    #conexion;
    #canal;
    #acciones;
    #rol;
    #cerrado;

    /**
     * @param {{alConectar?: Function, alDesconectar?: Function, alRecibir?: Function}} acciones
     */
    constructor(acciones = {}) {
        this.#conexion = null;
        this.#canal = null;
        this.#acciones = acciones && typeof acciones === 'object' ? acciones : {};
        this.#rol = null;
        this.#cerrado = false;
    }

    get conectado() {
        return this.#canal?.readyState === 'open';
    }

    get rol() {
        return this.#rol;
    }

    /**
     * Crea la oferta (lado host) y devuelve el código para compartir.
     * @returns {Promise<string>}
     */
    async crearOferta() {
        this.#rol = 'host';
        this.#cerrado = false;
        this.#crearConexion();

        this.#canal = this.#conexion.createDataChannel(NOMBRE_CANAL, { ordered: true });
        this.#configurarCanal();

        const oferta = await this.#conexion.createOffer();
        await this.#conexion.setLocalDescription(oferta);
        await this.#esperarIce();

        return codificarDescripcion(this.#conexion.localDescription);
    }

    /**
     * Acepta la oferta (lado invitado) y devuelve el código de respuesta.
     * @param {string} codigo
     * @returns {Promise<string>}
     */
    async aceptarOferta(codigo) {
        const oferta = decodificarDescripcion(codigo);
        if (!oferta || oferta.type !== 'offer') {
            throw new Error('Código de oferta inválido');
        }

        this.#rol = 'invitado';
        this.#cerrado = false;
        this.#crearConexion();

        this.#conexion.ondatachannel = (evento) => {
            this.#canal = evento.channel;
            this.#configurarCanal();
        };

        await this.#conexion.setRemoteDescription(oferta);
        const respuesta = await this.#conexion.createAnswer();
        await this.#conexion.setLocalDescription(respuesta);
        await this.#esperarIce();

        return codificarDescripcion(this.#conexion.localDescription);
    }

    /**
     * Completa la conexión en el host con la respuesta del invitado.
     * @param {string} codigo
     * @returns {Promise<void>}
     */
    async aceptarRespuesta(codigo) {
        if (!this.#conexion) {
            throw new Error('No hay una oferta pendiente');
        }

        const respuesta = decodificarDescripcion(codigo);
        if (!respuesta || respuesta.type !== 'answer') {
            throw new Error('Código de respuesta inválido');
        }

        await this.#conexion.setRemoteDescription(respuesta);
    }

    /**
     * Envía un mensaje por el canal.
     * @param {object} mensaje
     * @returns {boolean} true si se envió
     */
    enviar(mensaje) {
        if (!this.conectado) {
            return false;
        }

        const texto = serializarMensaje(mensaje);
        if (!texto) {
            return false;
        }

        try {
            this.#canal.send(texto);
            return true;
        } catch {
            return false;
        }
    }

    /** Cierra la conexión sin avisar como desconexión. */
    cerrar() {
        this.#cerrado = true;

        try {
            this.#canal?.close();
        } catch {
            // El canal ya estaba cerrado.
        }

        try {
            this.#conexion?.close();
        } catch {
            // La conexión ya estaba cerrada.
        }

        this.#canal = null;
        this.#conexion = null;
    }

    #crearConexion() {
        this.#conexion = new RTCPeerConnection({
            iceServers: SERVIDORES_ICE,
            iceCandidatePoolSize: 0
        });

        this.#conexion.addEventListener('connectionstatechange', () => {
            const estado = this.#conexion?.connectionState;
            if (estado === 'failed' || estado === 'disconnected' || estado === 'closed') {
                this.#avisarDesconexion();
            }
        });
    }

    #configurarCanal() {
        if (!this.#canal) {
            return;
        }

        this.#canal.addEventListener('open', () => {
            this.#acciones.alConectar?.();
        });

        this.#canal.addEventListener('close', () => {
            this.#avisarDesconexion();
        });

        this.#canal.addEventListener('message', (evento) => {
            const mensaje = parsearMensaje(evento.data);
            if (mensaje) {
                this.#acciones.alRecibir?.(mensaje);
            }
        });
    }

    #avisarDesconexion() {
        if (this.#cerrado) {
            return;
        }

        this.#cerrado = true;
        this.#acciones.alDesconectar?.();
    }

    #esperarIce() {
        return new Promise((resolver) => {
            if (!this.#conexion || this.#conexion.iceGatheringState === 'complete') {
                resolver();
                return;
            }

            const alCambiar = () => {
                if (this.#conexion?.iceGatheringState === 'complete') {
                    clearTimeout(temporizador);
                    this.#conexion.removeEventListener('icegatheringstatechange', alCambiar);
                    resolver();
                }
            };

            const temporizador = setTimeout(() => {
                this.#conexion?.removeEventListener('icegatheringstatechange', alCambiar);
                resolver();
            }, ESPERA_ICE_MS);

            this.#conexion.addEventListener('icegatheringstatechange', alCambiar);
        });
    }
}
