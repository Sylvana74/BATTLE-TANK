import { TIPOS_MENSAJE, crearMensaje, parsearMensaje, serializarMensaje } from './protocoloRed.js';
import { idPeerDeSala } from './codigoSala.js';
import { obtenerServidoresIce } from './servidoresIce.js';
import { ERRORES_CANAL, TIEMPOS_CANAL, errorCanal } from './erroresCanal.js';
import { paginaOculta } from './visibilidadPagina.js';

export { ERRORES_CANAL, TIEMPOS_CANAL };

const ESPERA_AVISO_LLENA = 400;

function traducirErrorPeer(error) {
    switch (error?.type) {
        case 'unavailable-id':
            return errorCanal(ERRORES_CANAL.CODIGO_OCUPADO);
        case 'peer-unavailable':
            return errorCanal(ERRORES_CANAL.SALA_INEXISTENTE);
        case 'browser-incompatible':
            return errorCanal(ERRORES_CANAL.SIN_P2P);
        default:
            return errorCanal(ERRORES_CANAL.SIN_SERVIDOR);
    }
}

function crearPeerGlobal(id, opciones) {
    if (!CanalP2P.disponible()) {
        throw errorCanal(ERRORES_CANAL.SIN_P2P);
    }
    return new globalThis.Peer(id, opciones);
}

export class CanalP2P {
    #crearPeer;
    #obtenerIce;
    #reloj;
    #tiempos;
    #peer;
    #conexion;
    #acciones;
    #rol;
    #codigo;
    #cerrado;
    #reconectando;
    #finReconexion;
    #ultimoDato;
    #latido;
    #reintento;
    #remotoOculto;
    #estabaOculto;

    constructor(acciones = {}, {
        crearPeer = crearPeerGlobal,
        obtenerIce = obtenerServidoresIce,
        reloj = () => Date.now(),
        tiempos = TIEMPOS_CANAL
    } = {}) {
        this.#acciones = acciones && typeof acciones === 'object' ? acciones : {};
        this.#crearPeer = crearPeer;
        this.#obtenerIce = obtenerIce;
        this.#reloj = reloj;
        this.#tiempos = { ...TIEMPOS_CANAL, ...tiempos };
        this.#peer = null;
        this.#conexion = null;
        this.#rol = null;
        this.#codigo = '';
        this.#cerrado = false;
        this.#reconectando = false;
        this.#finReconexion = 0;
        this.#ultimoDato = 0;
        this.#latido = null;
        this.#reintento = null;
        this.#remotoOculto = false;
        this.#estabaOculto = false;
    }

    static disponible() {
        return typeof globalThis.Peer === 'function' && typeof globalThis.RTCPeerConnection === 'function';
    }

    get conectado() {
        return Boolean(this.#conexion?.open);
    }

    get reconectando() {
        return this.#reconectando;
    }

    get rol() {
        return this.#rol;
    }

    async abrirSala(codigo) {
        this.#rol = 'host';
        this.#codigo = codigo;
        this.#cerrado = false;
        await this.#abrirPeer(idPeerDeSala(codigo));
        this.#peer.on('connection', (conexion) => this.#aceptarConexion(conexion));
        this.#iniciarLatido();
        return codigo;
    }

    async unirse(codigo) {
        this.#rol = 'invitado';
        this.#codigo = codigo;
        this.#cerrado = false;
        await this.#abrirPeer(undefined);
        await this.#conectarConAnfitrion(this.#tiempos.esperaConexion);
        this.#iniciarLatido();
    }

    presionEnvio() {
        const datos = this.#conexion?.dataChannel;
        if (!this.#conexion?.open || !datos) {
            return 0;
        }

        const cantidad = Number(datos.bufferedAmount);
        return Number.isFinite(cantidad) && cantidad > 0 ? cantidad : 0;
    }

    enviar(mensaje) {
        if (!this.conectado) {
            return false;
        }

        const texto = serializarMensaje(mensaje);
        if (!texto) {
            return false;
        }

        try {
            this.#conexion.send(texto);
            return true;
        } catch {
            return false;
        }
    }

    revisar() {
        if (this.#cerrado) {
            return;
        }

        const ahora = this.#reloj();
        const oculto = paginaOculta();

        if (oculto) {
            this.#estabaOculto = true;
            this.#ultimoDato = ahora;
            if (this.#reconectando) {
                this.#finReconexion = ahora + this.#tiempos.limiteReconexion;
            }
            if (this.#conexion?.open) {
                this.enviar(crearMensaje(TIPOS_MENSAJE.PING, { t: ahora, oculto: true }));
            }
            return;
        }

        if (this.#estabaOculto) {
            this.#estabaOculto = false;
            this.#ultimoDato = ahora;
            if (this.#reconectando) {
                this.#finReconexion = ahora + this.#tiempos.limiteReconexion;
            }
            if (this.#conexion?.open) {
                this.enviar(crearMensaje(TIPOS_MENSAJE.PING, { t: ahora, oculto: false }));
            }
            return;
        }

        if (this.#reconectando) {
            if (ahora >= this.#finReconexion) {
                this.#rendirse();
            }
            return;
        }

        if (!this.#conexion?.open) {
            return;
        }

        if (!this.#remotoOculto && ahora - this.#ultimoDato > this.#tiempos.silencioMaximo) {
            const perdida = this.#conexion;
            this.#perderConexion(perdida);
            this.#cerrarConexion(perdida);
            return;
        }

        this.enviar(crearMensaje(TIPOS_MENSAJE.PING, { t: ahora, oculto: false }));
    }

    soltar() {
        this.#reconectando = false;
        clearTimeout(this.#reintento);
        const conexion = this.#conexion;
        this.#conexion = null;
        this.#cerrarConexion(conexion);
    }

    cerrar() {
        this.#cerrado = true;
        this.#reconectando = false;
        clearInterval(this.#latido);
        clearTimeout(this.#reintento);
        const conexion = this.#conexion;
        this.#conexion = null;
        this.#cerrarConexion(conexion);

        try {
            this.#peer?.destroy();
        } catch {
            this.#peer = null;
        }
        this.#peer = null;
    }

    async #abrirPeer(id) {
        const iceServers = await this.#obtenerIce();
        const anterior = this.#peer;
        this.#peer = null;
        try {
            anterior?.destroy();
        } catch {
            this.#peer = null;
        }

        let peer;
        try {
            peer = this.#crearPeer(id, { debug: 0, config: { iceServers } });
        } catch {
            throw errorCanal(ERRORES_CANAL.SIN_P2P);
        }
        this.#peer = peer;

        await new Promise((resolver, rechazar) => {
            const alFallar = (error) => rechazar(traducirErrorPeer(error));
            peer.once('open', () => {
                peer.off('error', alFallar);
                resolver();
            });
            peer.once('error', alFallar);
        });

        peer.on('error', () => {});
        peer.on('disconnected', () => {
            if (this.#cerrado || this.#peer !== peer) {
                return;
            }
            try {
                peer.reconnect();
            } catch {
                this.#peer = peer;
            }
        });
    }

    #conectarConAnfitrion(espera) {
        const peer = this.#peer;
        const conexion = peer.connect(idPeerDeSala(this.#codigo), {
            reliable: true,
            serialization: 'raw'
        });

        return new Promise((resolver, rechazar) => {
            let terminado = false;
            let temporizador = null;

            const alFallar = (error) => terminar(traducirErrorPeer(error));
            const terminar = (error) => {
                if (terminado) {
                    return;
                }
                terminado = true;
                clearTimeout(temporizador);
                peer.off('error', alFallar);
                if (!error) {
                    resolver();
                    return;
                }
                if (this.#conexion === conexion) {
                    this.#conexion = null;
                }
                this.#cerrarConexion(conexion);
                rechazar(error);
            };

            temporizador = setTimeout(() => terminar(errorCanal(ERRORES_CANAL.SIN_RUTA)), espera);
            peer.on('error', alFallar);
            conexion.once('open', () => terminar(null));
            this.#vincularConexion(conexion);
        });
    }

    #aceptarConexion(conexion) {
        if (this.#cerrado) {
            this.#rechazarConexion(conexion);
            return;
        }

        const anterior = this.#conexion;
        if (anterior && anterior !== conexion && !this.#puedeReemplazar(anterior, conexion)) {
            this.#rechazarConexion(conexion);
            return;
        }

        if (anterior && anterior !== conexion) {
            this.#conexion = null;
            this.#cerrarConexion(anterior);
        }

        this.#vincularConexion(conexion);
    }

    #rechazarConexion(conexion) {
        conexion.once('open', () => {
            try {
                conexion.send(serializarMensaje(crearMensaje(TIPOS_MENSAJE.SALA_LLENA)));
            } catch {
                conexion.close();
                return;
            }
            setTimeout(() => conexion.close(), ESPERA_AVISO_LLENA);
        });
    }

    #puedeReemplazar(anterior, nueva) {
        if (!this.#conexionViva(anterior)) {
            return true;
        }
        return Boolean(nueva?.peer) && nueva.peer === anterior.peer;
    }

    #conexionViva(conexion) {
        if (!conexion?.open) {
            return false;
        }

        if ('peerConnection' in conexion && !conexion.peerConnection) {
            return false;
        }
        const rtc = conexion.peerConnection;
        const estadoRtc = rtc?.connectionState ?? rtc?.iceConnectionState;
        if (estadoRtc === 'failed' || estadoRtc === 'closed' || estadoRtc === 'disconnected') {
            return false;
        }

        const datos = conexion.dataChannel;
        if (datos?.readyState && datos.readyState !== 'open') {
            return false;
        }

        const ahora = this.#reloj();
        return !(this.#ultimoDato > 0 && ahora - this.#ultimoDato > this.#tiempos.silencioMaximo);
    }

    #vincularConexion(conexion) {
        this.#conexion = conexion;
        this.#remotoOculto = false;

        conexion.on('open', () => {
            if (this.#conexion !== conexion || this.#cerrado) {
                return;
            }
            this.#ultimoDato = this.#reloj();
            this.#reconectando = false;
            clearTimeout(this.#reintento);
            this.#vigilarRuta(conexion);
            this.#acciones.alConectar?.();
        });

        conexion.on('data', (datos) => {
            if (this.#conexion !== conexion) {
                return;
            }
            this.#ultimoDato = this.#reloj();
            const mensaje = parsearMensaje(typeof datos === 'string' ? datos : String(datos));
            if (!mensaje) {
                return;
            }
            if (mensaje.tipo === TIPOS_MENSAJE.PING && typeof mensaje.oculto === 'boolean') {
                this.#remotoOculto = mensaje.oculto;
            }
            if (mensaje.tipo === TIPOS_MENSAJE.SALA_LLENA) {
                this.cerrar();
                this.#acciones.alRechazado?.();
                return;
            }
            this.#acciones.alRecibir?.(mensaje);
        });

        conexion.on('close', () => this.#perderConexion(conexion));
        conexion.on('error', () => this.#perderConexion(conexion));
    }

    #vigilarRuta(conexion) {
        const rtc = conexion.peerConnection;
        rtc?.addEventListener?.('iceconnectionstatechange', () => {
            if (rtc.iceConnectionState === 'failed' || rtc.iceConnectionState === 'closed') {
                this.#perderConexion(conexion);
                this.#cerrarConexion(conexion);
            }
        });
    }

    #perderConexion(conexion) {
        if (this.#cerrado || !conexion || conexion !== this.#conexion) {
            return;
        }

        this.#conexion = null;
        this.#remotoOculto = false;

        if (!this.#reconectando) {
            this.#reconectando = true;
            this.#finReconexion = this.#reloj() + this.#tiempos.limiteReconexion;
            this.#acciones.alReconectando?.();
        }

        if (this.#rol === 'invitado') {
            this.#programarReintento();
        }
    }

    #programarReintento() {
        clearTimeout(this.#reintento);
        this.#reintento = setTimeout(() => this.#reintentar(), this.#tiempos.pausaReintento);
    }

    async #reintentar() {
        if (this.#cerrado || !this.#reconectando) {
            return;
        }

        try {
            if (!this.#peer || this.#peer.destroyed) {
                await this.#abrirPeer(undefined);
            } else if (this.#peer.disconnected) {
                this.#peer.reconnect();
            }
            await this.#conectarConAnfitrion(this.#tiempos.esperaReintento);
        } catch {
            if (!this.#cerrado && this.#reconectando) {
                this.#programarReintento();
            }
        }
    }

    #rendirse() {
        this.#reconectando = false;
        this.#cerrado = true;
        clearInterval(this.#latido);
        clearTimeout(this.#reintento);
        this.#acciones.alDesconectar?.();
    }

    #iniciarLatido() {
        clearInterval(this.#latido);
        this.#latido = setInterval(() => this.revisar(), this.#tiempos.latido);
    }

    #cerrarConexion(conexion) {
        try {
            conexion?.close();
        } catch {
            return;
        }
    }
}
