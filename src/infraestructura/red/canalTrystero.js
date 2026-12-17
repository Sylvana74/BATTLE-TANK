import { accionesActivas } from './sesionRed.js';
import { parsearMensaje, serializarMensaje } from './protocoloRed.js';

/**
 * Canal de datos WebRTC señalizado por relays públicos (Trystero).
 *
 * Reemplaza el intercambio manual de oferta/respuesta: ambos jugadores entran
 * a la misma sala con un código corto y Trystero se encarga del handshake y de
 * los candidatos ICE. Una vez conectados, los mensajes de la partida viajan
 * directo entre los navegadores, igual que con `CanalP2P`.
 *
 * Expone la misma interfaz que consume `SalaSesion`:
 * `entrar`, `enviar`, `cerrar`, `conectado` y `rol`.
 */

export const APP_ID = 'battle-tank-v7';

/**
 * Tiempo máximo para que el otro jugador se una y confirme.
 * Cinco minutos: alcanza para compartir el código y tipearlo sin apuro.
 */
export const ESPERA_CONFIRMACION_MS = 5 * 60 * 1000;

const NOMBRE_ACCION = 'battle-tank';

export class CanalTrystero {
    #acciones;
    #sala;
    #accion;
    #conectado;
    #cerrado;
    #rol;
    #temporizador;
    #joinRoom;
    #appId;
    #esperaMs;

    /**
     * @param {{alConectar?: Function, alDesconectar?: Function, alRecibir?: Function, alFallar?: Function}} acciones
     * @param {{joinRoom?: Function|null, appId?: string, esperaMs?: number}} opciones
     *   `joinRoom` y `esperaMs` permiten inyectar dobles en las pruebas.
     */
    constructor(acciones = {}, { joinRoom = null, appId = APP_ID, esperaMs = ESPERA_CONFIRMACION_MS } = {}) {
        this.#acciones = acciones && typeof acciones === 'object' ? acciones : {};
        this.#sala = null;
        this.#accion = null;
        this.#conectado = false;
        this.#cerrado = false;
        this.#rol = null;
        this.#temporizador = null;
        this.#joinRoom = typeof joinRoom === 'function' ? joinRoom : null;
        this.#appId = typeof appId === 'string' && appId.length > 0 ? appId : APP_ID;
        this.#esperaMs = Number.isFinite(esperaMs) && esperaMs > 0 ? esperaMs : ESPERA_CONFIRMACION_MS;
    }

    get conectado() {
        return this.#conectado;
    }

    get rol() {
        return this.#rol;
    }

    /**
     * Entra a la sala del código dado y queda esperando al otro jugador.
     * @param {string} codigo
     * @param {'host'|'invitado'} rol
     * @returns {Promise<boolean>} true si la sala se abrió
     */
    async entrar(codigo, rol = 'host') {
        this.cerrar();

        if (typeof codigo !== 'string' || codigo.length === 0) {
            return false;
        }

        this.#cerrado = false;
        this.#conectado = false;
        this.#rol = rol;

        let unirse = this.#joinRoom;
        if (!unirse) {
            try {
                const modulo = await import('../../../lib/trystero.min.mjs');
                unirse = modulo.joinRoom;
            } catch {
                unirse = null;
            }
        }

        if (typeof unirse !== 'function' || this.#cerrado) {
            this.#cerrado = true;
            return false;
        }

        try {
            const sala = unirse(
                {
                    appId: this.#appId,
                    // Cada pestaña es un jugador distinto: así dos pestañas
                    // del mismo navegador también pueden jugar entre sí.
                    identity: 'none',
                    // El código cifra el descubrimiento: sin él, el relay no
                    // puede leer el handshake ni listar la sala.
                    password: `battle-tank:${codigo}`,
                    maxUsers: 2
                },
                codigo
            );

            this.#sala = sala;

            const accion = sala.makeAction(NOMBRE_ACCION);
            this.#accion = accion;
            // `onReceive` es la compuerta que acepta o rechaza datos;
            // `onMessage` es el listener real de los mensajes.
            accion.onMessage((datos) => {
                const texto = typeof datos === 'string' ? datos : serializarMensaje(datos);
                const mensaje = parsearMensaje(texto);
                if (mensaje) {
                    accionesActivas(this.#acciones)?.alRecibir?.(mensaje);
                }
            });

            sala.onPeerJoin(() => this.#alEntrarPeer());
            sala.onPeerLeave(() => this.#alSalirPeer());
            sala.onError?.((error) => this.#alError(error));

            this.#programarEspera();
            return true;
        } catch {
            this.cerrar();
            return false;
        }
    }

    /**
     * Envía un mensaje de la partida por el canal directo.
     * @param {object} mensaje
     * @returns {boolean}
     */
    enviar(mensaje) {
        if (!this.conectado || !this.#accion) {
            return false;
        }

        const texto = serializarMensaje(mensaje);
        if (!texto) {
            return false;
        }

        try {
            this.#accion.send(texto);
            return true;
        } catch {
            return false;
        }
    }

    /** Sale de la sala y cancela la espera sin avisar desconexión. */
    cerrar() {
        this.#cerrado = true;
        this.#conectado = false;
        this.#cancelarEspera();

        const sala = this.#sala;
        this.#sala = null;
        this.#accion = null;

        try {
            sala?.leave?.();
        } catch {
            // La sala ya estaba cerrada.
        }
    }

    #alEntrarPeer() {
        if (this.#cerrado || this.#conectado) {
            return;
        }

        this.#conectado = true;
        this.#cancelarEspera();
        accionesActivas(this.#acciones)?.alConectar?.();
    }

    #alSalirPeer() {
        if (this.#cerrado || !this.#conectado) {
            return;
        }

        this.#conectado = false;
        accionesActivas(this.#acciones)?.alDesconectar?.();
    }

    #alError(error) {
        if (this.#cerrado || this.#conectado) {
            return;
        }

        const clave = error?.code === 'room-full'
            ? 'sala.mensajes.salaLlena'
            : 'sala.mensajes.errorSala';

        const acciones = accionesActivas(this.#acciones);
        this.cerrar();
        acciones?.alFallar?.(clave);
    }

    #programarEspera() {
        this.#cancelarEspera();

        this.#temporizador = setTimeout(() => {
            this.#temporizador = null;
            if (this.#conectado || this.#cerrado) {
                return;
            }

            const acciones = accionesActivas(this.#acciones);
            this.cerrar();
            acciones?.alFallar?.('sala.mensajes.tiempoAgotado');
        }, this.#esperaMs);

        // En Node (pruebas) el timer no debe mantener vivo el proceso.
        this.#temporizador?.unref?.();
    }

    #cancelarEspera() {
        if (this.#temporizador) {
            clearTimeout(this.#temporizador);
            this.#temporizador = null;
        }
    }
}
