import {
    codificarDescripcion,
    decodificarDescripcion
} from './senalizacion.js';
import { parsearMensaje, serializarMensaje } from './protocoloRed.js';
import { accionesActivas } from './sesionRed.js';
import {
    TIEMPO_MAXIMO_ICE_MS,
    obtenerServidoresIce
} from './configuracionIce.js';
import {
    ESPERA_RECUPERACION_MS,
    decisionDesconexion
} from './estadoConexion.js';

const NOMBRE_CANAL = 'battle-tank';

/**
 * Canal de datos WebRTC entre dos jugadores.
 *
 * La señalización es manual (oferta/respuesta como texto copiable), así que
 * funciona sin depender de servidores externos. Como el intercambio es único,
 * no hay trickle ICE: el código se genera cuando el gathering terminó (o al
 * agotarse el tiempo máximo) para que el SDP viaje completo.
 *
 * STUN viene configurado por defecto; para NAT simétricas hay que inyectar un
 * TURN en `BATTLE_TANK_ICE_SERVERS` (ver `configuracionIce.js`).
 */
export class CanalP2P {
    #conexion;
    #canal;
    #acciones;
    #rol;
    #cerrado;
    #temporizadorDesconexion;
    #fabricaConexion;

    /**
     * @param {{alConectar?: Function, alDesconectar?: Function, alRecibir?: Function}} acciones
     * @param {{crearConexion?: (() => object)|null}} opciones
     *   `crearConexion` permite inyectar una conexión falsa en las pruebas.
     */
    constructor(acciones = {}, { crearConexion = null } = {}) {
        this.#conexion = null;
        this.#canal = null;
        this.#acciones = acciones && typeof acciones === 'object' ? acciones : {};
        this.#rol = null;
        this.#cerrado = false;
        this.#temporizadorDesconexion = null;
        this.#fabricaConexion = typeof crearConexion === 'function' ? crearConexion : null;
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
        this.#cancelarEsperaDesconexion();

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
        this.#conexion = this.#fabricaConexion
            ? this.#fabricaConexion()
            : new RTCPeerConnection({
                iceServers: obtenerServidoresIce(),
                iceCandidatePoolSize: 0
            });

        this.#conexion.addEventListener('connectionstatechange', () => {
            this.#evaluarEstadoConexion();
        });
    }

    /**
     * Decide si el cambio de estado implica cerrar la sesión.
     *
     * `disconnected` suele recuperarse solo, así que se le da una ventana de
     * gracia. Si vuelve a `connected` se cancela; si sigue caído al vencer el
     * plazo (o el estado es `failed`/`closed`), se avisa la desconexión.
     */
    #evaluarEstadoConexion() {
        const estado = this.#conexion?.connectionState;
        const decision = decisionDesconexion(estado, false);

        if (decision === 'nada') {
            this.#cancelarEsperaDesconexion();
            return;
        }

        if (decision === 'avisar') {
            this.#cancelarEsperaDesconexion();
            this.#avisarDesconexion();
            return;
        }

        if (this.#temporizadorDesconexion) {
            return;
        }

        this.#temporizadorDesconexion = setTimeout(() => {
            this.#temporizadorDesconexion = null;
            if (decisionDesconexion(this.#conexion?.connectionState, true) === 'avisar') {
                this.#avisarDesconexion();
            }
        }, ESPERA_RECUPERACION_MS);
    }

    #cancelarEsperaDesconexion() {
        if (this.#temporizadorDesconexion) {
            clearTimeout(this.#temporizadorDesconexion);
            this.#temporizadorDesconexion = null;
        }
    }

    #configurarCanal() {
        if (!this.#canal) {
            return;
        }

        this.#canal.addEventListener('open', () => {
            accionesActivas(this.#acciones)?.alConectar?.();
        });

        this.#canal.addEventListener('close', () => {
            this.#avisarDesconexion();
        });

        this.#canal.addEventListener('message', (evento) => {
            const mensaje = parsearMensaje(evento.data);
            if (mensaje) {
                accionesActivas(this.#acciones)?.alRecibir?.(mensaje);
            }
        });
    }

    #avisarDesconexion() {
        if (this.#cerrado) {
            return;
        }

        this.#cerrado = true;
        accionesActivas(this.#acciones)?.alDesconectar?.();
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
                // Sin trickle no hay forma de mandar los candidatos que lleguen
                // después: avisamos para que se pueda regenerar el código.
                console.warn(
                    'ICE no terminó de reunir candidatos a tiempo; la conexión puede fallar. Regenerá el código e intentá de nuevo.'
                );
                resolver();
            }, TIEMPO_MAXIMO_ICE_MS);

            this.#conexion.addEventListener('icegatheringstatechange', alCambiar);
        });
    }
}
