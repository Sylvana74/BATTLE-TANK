import { TIPOS_MENSAJE, crearMensaje, parsearMensaje, serializarMensaje } from './protocoloRed.js';
import { obtenerServidoresIce } from './servidoresIce.js';
import { ClienteMqtt } from './clienteMqtt.js';
import { claveDeSala, cifrar, descifrar, temaDeSala } from './cifradoSala.js';
import { ERRORES_CANAL, TIEMPOS_CANAL, errorCanal } from './erroresCanal.js';
import { paginaOculta } from './visibilidadPagina.js';

export const SERVIDORES_RESPALDO = Object.freeze([
    'wss://broker.emqx.io:8084/mqtt',
    'wss://broker.hivemq.com:8884/mqtt'
]);

const ESPERA_BROKER = 6000;
const ESPERA_RESPUESTA = 7000;
const ESPERA_CANDIDATOS = 3000;
const ESPERA_APERTURA = 15000;

function esperarCandidatos(rtc, espera) {
    if (rtc.iceGatheringState === 'complete') {
        return Promise.resolve();
    }
    return new Promise((resolver) => {
        const temporizador = setTimeout(listo, espera);
        function listo() {
            clearTimeout(temporizador);
            rtc.removeEventListener('icegatheringstatechange', revisar);
            resolver();
        }
        function revisar() {
            if (rtc.iceGatheringState === 'complete') {
                listo();
            }
        }
        rtc.addEventListener('icegatheringstatechange', revisar);
    });
}

export function primeraRespuesta(promesas) {
    return new Promise((resolver) => {
        let pendientes = promesas.length;
        if (pendientes === 0) {
            resolver(null);
            return;
        }
        for (const promesa of promesas) {
            Promise.resolve(promesa).then((valor) => {
                if (valor) {
                    resolver(valor);
                }
            }, () => null).finally(() => {
                pendientes -= 1;
                if (pendientes === 0) {
                    resolver(null);
                }
            });
        }
    });
}

function crearRtcGlobal(configuracion) {
    return new globalThis.RTCPeerConnection(configuracion);
}

export class CanalRespaldo {
    #acciones;
    #crearCliente;
    #crearRtc;
    #obtenerIce;
    #reloj;
    #tiempos;
    #servidores;
    #rol;
    #clientes;
    #tema;
    #clave;
    #iceServers;
    #rtc;
    #canalDatos;
    #idInvitado;
    #ultimaOferta;
    #cerrado;
    #reconectando;
    #finReconexion;
    #ultimoDato;
    #latido;
    #reintento;
    #generarId;
    #idInvitadoRemoto;
    #remotoOculto;
    #estabaOculto;

    constructor(acciones = {}, {
        crearCliente = (url) => new ClienteMqtt(url),
        crearRtc = crearRtcGlobal,
        obtenerIce = obtenerServidoresIce,
        reloj = () => Date.now(),
        tiempos = TIEMPOS_CANAL,
        servidores = SERVIDORES_RESPALDO,
        generarId = () => Math.random().toString(36).slice(2, 12)
    } = {}) {
        this.#acciones = acciones && typeof acciones === 'object' ? acciones : {};
        this.#crearCliente = crearCliente;
        this.#crearRtc = crearRtc;
        this.#obtenerIce = obtenerIce;
        this.#reloj = reloj;
        this.#tiempos = { ...TIEMPOS_CANAL, ...tiempos };
        this.#servidores = [...servidores];
        this.#generarId = generarId;
        this.#idInvitadoRemoto = '';
        this.#remotoOculto = false;
        this.#estabaOculto = false;
        this.#rol = null;
        this.#clientes = [];
        this.#tema = '';
        this.#clave = null;
        this.#iceServers = [];
        this.#rtc = null;
        this.#canalDatos = null;
        this.#idInvitado = '';
        this.#ultimaOferta = '';
        this.#cerrado = false;
        this.#reconectando = false;
        this.#finReconexion = 0;
        this.#ultimoDato = 0;
        this.#latido = null;
        this.#reintento = null;
    }

    static disponible() {
        return typeof globalThis.RTCPeerConnection === 'function' &&
            typeof globalThis.WebSocket === 'function' &&
            Boolean(globalThis.crypto?.subtle);
    }

    get conectado() {
        return this.#canalDatos?.readyState === 'open';
    }

    get reconectando() {
        return this.#reconectando;
    }

    get rol() {
        return this.#rol;
    }

    async abrirSala(codigo) {
        this.#rol = 'host';
        await this.#preparar(codigo);

        const conectados = await Promise.all(this.#servidores.map((url) => this.#abrirCliente(url).catch(() => null)));
        this.#clientes = conectados.filter(Boolean);
        if (this.#clientes.length === 0) {
            throw errorCanal(ERRORES_CANAL.SIN_SERVIDOR);
        }

        for (const cliente of this.#clientes) {
            cliente.alRecibir((tema, texto) => this.#recibirSenal(cliente, tema, texto));
            cliente.suscribir(this.#tema + '/anfitrion');
        }
        this.#iniciarLatido();
        return codigo;
    }

    async unirse(codigo) {
        this.#rol = 'invitado';
        await this.#preparar(codigo);
        if (!this.#idInvitado) {
            this.#idInvitado = this.#generarId();
        }
        await this.#intentarUnirse(ESPERA_APERTURA);
        this.#iniciarLatido();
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
            this.#canalDatos.send(texto);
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
            if (this.conectado) {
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
            if (this.conectado) {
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

        if (!this.conectado) {
            return;
        }

        if (!this.#remotoOculto && ahora - this.#ultimoDato > this.#tiempos.silencioMaximo) {
            this.#perderConexion(this.#canalDatos);
            return;
        }

        this.enviar(crearMensaje(TIPOS_MENSAJE.PING, { t: ahora, oculto: false }));
    }

    soltar() {
        this.#reconectando = false;
        clearTimeout(this.#reintento);
        this.#cerrarRtc();
    }

    cerrar() {
        this.#cerrado = true;
        this.#reconectando = false;
        clearInterval(this.#latido);
        clearTimeout(this.#reintento);
        this.#cerrarRtc();
        for (const cliente of this.#clientes) {
            cliente.cerrar();
        }
        this.#clientes = [];
    }

    async #preparar(codigo) {
        this.#cerrado = false;
        if (!globalThis.crypto?.subtle || (this.#crearRtc === crearRtcGlobal && !CanalRespaldo.disponible())) {
            throw errorCanal(ERRORES_CANAL.SIN_P2P);
        }
        this.#tema = await temaDeSala(codigo);
        this.#clave = await claveDeSala(codigo);
        this.#iceServers = await this.#obtenerIce();
    }

    async #abrirCliente(url) {
        const cliente = this.#crearCliente(url);
        await cliente.conectar(ESPERA_BROKER);
        return cliente;
    }

    async #publicar(cliente, destino, datos) {
        const texto = await cifrar(this.#clave, datos);
        return cliente.publicar(this.#tema + destino, texto);
    }

    async #intentarUnirse(esperaApertura) {
        this.#cerrarRtc();
        const rtc = this.#crearRtc({ iceServers: this.#iceServers });
        this.#rtc = rtc;
        const canalDatos = rtc.createDataChannel('juego', { ordered: true });
        this.#vincularCanalDatos(canalDatos, rtc);
        await rtc.setLocalDescription(await rtc.createOffer());
        await esperarCandidatos(rtc, ESPERA_CANDIDATOS);
        const oferta = { tipo: 'oferta', de: this.#idInvitado, sdp: rtc.localDescription.sdp };

        const clientes = (await Promise.all(this.#servidores.map((url) => this.#clienteAbierto(url)))).filter(Boolean);
        if (clientes.length === 0) {
            this.#cerrarRtc();
            throw errorCanal(ERRORES_CANAL.SIN_SERVIDOR);
        }

        const respuesta = await primeraRespuesta(clientes.map((cliente) => this.#pedirRespuesta(cliente, oferta)));
        if (this.#cerrado || this.#rtc !== rtc) {
            throw errorCanal(ERRORES_CANAL.SIN_RUTA);
        }
        if (respuesta?.tipo === 'llena') {
            this.#cerrarRtc();
            throw errorCanal(ERRORES_CANAL.SALA_LLENA);
        }
        if (respuesta?.tipo !== 'respuesta' || typeof respuesta.sdp !== 'string') {
            this.#cerrarRtc();
            throw errorCanal(ERRORES_CANAL.SALA_INEXISTENTE);
        }

        await rtc.setRemoteDescription({ type: 'answer', sdp: respuesta.sdp });
        await this.#esperarApertura(canalDatos, esperaApertura);
    }

    async #clienteAbierto(url) {
        const existente = this.#clientes.find((item) => item.url === url && item.abierto);
        if (existente) {
            return existente;
        }
        try {
            const cliente = await this.#abrirCliente(url);
            this.#clientes = this.#clientes.filter((item) => item.url !== url).concat(cliente);
            return cliente;
        } catch {
            return null;
        }
    }

    #pedirRespuesta(cliente, oferta) {
        const destinoPropio = this.#tema + '/invitado/' + this.#idInvitado;
        return new Promise((resolver) => {
            const temporizador = setTimeout(() => resolver(null), ESPERA_RESPUESTA);
            cliente.alRecibir(async (tema, texto) => {
                if (tema !== destinoPropio) {
                    return;
                }
                const datos = await descifrar(this.#clave, texto);
                if (datos?.tipo === 'respuesta' || datos?.tipo === 'llena') {
                    clearTimeout(temporizador);
                    resolver(datos);
                }
            });
            cliente.suscribir(destinoPropio);
            this.#publicar(cliente, '/anfitrion', oferta);
        });
    }

    #esperarApertura(canalDatos, espera) {
        if (canalDatos.readyState === 'open') {
            return Promise.resolve();
        }
        return new Promise((resolver, rechazar) => {
            const temporizador = setTimeout(() => {
                this.#cerrarRtc();
                rechazar(errorCanal(ERRORES_CANAL.SIN_RUTA));
            }, espera);
            canalDatos.addEventListener('open', () => {
                clearTimeout(temporizador);
                resolver();
            }, { once: true });
        });
    }

    async #recibirSenal(cliente, tema, texto) {
        if (this.#cerrado || tema !== this.#tema + '/anfitrion') {
            return;
        }
        const datos = await descifrar(this.#clave, texto);
        if (datos?.tipo !== 'oferta' || typeof datos.sdp !== 'string' || typeof datos.de !== 'string') {
            return;
        }
        if (datos.sdp === this.#ultimaOferta) {
            return;
        }
        this.#ultimaOferta = datos.sdp;
        const destino = '/invitado/' + datos.de;

        if (this.conectado && datos.de !== this.#idInvitadoRemoto && this.#conexionViva()) {
            this.#publicar(cliente, destino, { tipo: 'llena' });
            return;
        }

        this.#idInvitadoRemoto = datos.de;
        this.#cerrarRtc();
        const rtc = this.#crearRtc({ iceServers: this.#iceServers });
        this.#rtc = rtc;
        rtc.addEventListener('datachannel', (evento) => {
            if (this.#rtc === rtc) {
                this.#vincularCanalDatos(evento.channel, rtc);
            }
        });

        try {
            await rtc.setRemoteDescription({ type: 'offer', sdp: datos.sdp });
            await rtc.setLocalDescription(await rtc.createAnswer());
            await esperarCandidatos(rtc, ESPERA_CANDIDATOS);
            if (this.#rtc === rtc) {
                await this.#publicar(cliente, destino, { tipo: 'respuesta', sdp: rtc.localDescription.sdp });
            }
        } catch {
            if (this.#rtc === rtc) {
                this.#cerrarRtc();
            }
        }
    }

    #conexionViva() {
        if (!this.conectado) {
            return false;
        }

        const rtc = this.#rtc;
        const estado = rtc?.connectionState ?? rtc?.iceConnectionState;
        if (estado === 'failed' || estado === 'closed' || estado === 'disconnected') {
            return false;
        }

        const ahora = this.#reloj();
        return !(this.#ultimoDato > 0 && ahora - this.#ultimoDato > this.#tiempos.silencioMaximo);
    }

    #vincularCanalDatos(canalDatos, rtc) {
        this.#canalDatos = canalDatos;
        this.#remotoOculto = false;

        canalDatos.addEventListener('open', () => {
            if (this.#canalDatos !== canalDatos || this.#cerrado) {
                return;
            }
            this.#ultimoDato = this.#reloj();
            this.#reconectando = false;
            clearTimeout(this.#reintento);
            this.#acciones.alConectar?.();
        });

        canalDatos.addEventListener('message', (evento) => {
            if (this.#canalDatos !== canalDatos) {
                return;
            }
            this.#ultimoDato = this.#reloj();
            const mensaje = parsearMensaje(typeof evento.data === 'string' ? evento.data : '');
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

        canalDatos.addEventListener('close', () => this.#perderConexion(canalDatos));
        rtc.addEventListener('connectionstatechange', () => {
            if (rtc.connectionState === 'failed' || rtc.connectionState === 'closed') {
                this.#perderConexion(canalDatos);
            }
        });
    }

    #perderConexion(canalDatos) {
        if (this.#cerrado || !canalDatos || canalDatos !== this.#canalDatos) {
            return;
        }
        this.#cerrarRtc();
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
            await this.#intentarUnirse(this.#tiempos.esperaReintento);
        } catch {
            if (!this.#cerrado && this.#reconectando) {
                this.#programarReintento();
            }
        }
    }

    #rendirse() {
        this.cerrar();
        this.#acciones.alDesconectar?.();
    }

    #iniciarLatido() {
        clearInterval(this.#latido);
        this.#latido = setInterval(() => this.revisar(), this.#tiempos.latido);
    }

    #cerrarRtc() {
        const canalDatos = this.#canalDatos;
        const rtc = this.#rtc;
        this.#canalDatos = null;
        this.#rtc = null;
        try {
            canalDatos?.close();
            rtc?.close();
        } catch {
            return;
        }
    }
}
