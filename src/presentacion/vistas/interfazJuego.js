const RUTA_SONIDO_ON = 'assets/graficos/controles/icon_sound.png';
const RUTA_SONIDO_OFF = 'assets/graficos/controles/icon_sound_disabled.png';

/** Texto del indicador de estado de la sala. */
const TEXTO_ESTADO_SALA = Object.freeze({
    inactiva: 'Desconectado',
    generando: 'Generando código…',
    'oferta-lista': 'Esperando respuesta',
    'esperando-conexion': 'Conectando…',
    conectada: 'Conectado',
    desconectada: 'Conexión perdida',
    error: 'Error'
});

/**
 * Interfaz HTML de la partida: menú principal, pausa, mejoras entre oleadas y
 * pantalla de fin.
 *
 * Es una vista pura de presentación: no conoce reglas de juego, solo muestra u
 * oculta pantallas y avisa de las acciones del usuario mediante callbacks.
 * Usa delegación de eventos para que los botones dinámicos (mejoras) no
 * requieran volver a enlazarse.
 */
export class InterfazJuego {
    #acciones;
    #pantallas;
    #elementos;
    #elementosSala;
    #contenedor;
    #controladorEventos;
    #modoSeleccionado;
    #temporizadorPista;
    #temporizadorCopia;

    /**
     * @param {{alElegirNivel?: Function, alReanudar?: Function, alVolverAlMenu?: Function, alReintentar?: Function, alElegirMejora?: Function, alContinuar?: Function, alPausar?: Function, alElegirModoOnline?: Function, alCrearSala?: Function, alUnirseSala?: Function, alConectarSala?: Function, alIniciarPartidaOnline?: Function, alReconectarSala?: Function, alCancelarSala?: Function, alReconectar?: Function}} acciones
     */
    constructor(acciones = {}) {
        this.#acciones = acciones && typeof acciones === 'object' ? acciones : {};
        this.#controladorEventos = new AbortController();
        this.#contenedor = document.querySelector('.contenedor-juego');
        this.#modoSeleccionado = 'supervivencia';
        this.#temporizadorPista = null;
        this.#temporizadorCopia = null;

        this.#pantallas = {
            menu: document.getElementById('pantalla-menu'),
            sala: document.getElementById('pantalla-sala'),
            pausa: document.getElementById('pantalla-pausa'),
            mejoras: document.getElementById('pantalla-mejoras'),
            fin: document.getElementById('pantalla-fin')
        };

        this.#elementosSala = {
            titulo: document.getElementById('sala-titulo'),
            estado: document.getElementById('sala-estado'),
            latencia: document.getElementById('sala-latencia'),
            mensaje: document.getElementById('sala-mensaje'),
            nivel: document.getElementById('sala-nivel'),
            bloqueNivel: document.getElementById('sala-bloque-nivel'),
            bloqueHost: document.getElementById('sala-bloque-host'),
            bloqueInvitado: document.getElementById('sala-bloque-invitado'),
            oferta: document.getElementById('sala-oferta'),
            ofertaEntrada: document.getElementById('sala-oferta-entrada'),
            respuesta: document.getElementById('sala-respuesta'),
            respuestaEntrada: document.getElementById('sala-respuesta-entrada'),
            botonIniciar: document.querySelector('[data-sala="iniciar"]'),
            botonReconectarFin: document.getElementById('boton-reconectar-fin'),
            botonReintentar: document.querySelector('[data-menu="reintentar"]')
        };


        this.#elementos = {
            tituloFin: document.getElementById('titulo-fin'),
            resumenFin: document.getElementById('resumen-fin'),
            opcionesMejoras: document.getElementById('opciones-mejoras'),
            botonSonido: document.getElementById('boton-sonido'),
            iconoSonido: document.querySelector('#boton-sonido .hud-icono'),
            botonAjustes: document.getElementById('boton-ajustes'),
            panelAudio: document.getElementById('panel-audio'),
            pistaApuntado: document.getElementById('pista-apuntado'),
            entradasAudio: Array.from(document.querySelectorAll('[data-audio]')),
            salidasAudio: new Map(
                Array.from(document.querySelectorAll('[data-audio-valor]'))
                    .map((elemento) => [elemento.dataset.audioValor, elemento])
            )
        };

        this.#vincularEventos();
    }

    #vincularEventos() {
        const { signal } = this.#controladorEventos;

        document.addEventListener('click', (evento) => {
            const objetivo = evento.target instanceof Element ? evento.target : null;
            if (!objetivo) {
                return;
            }

            const botonSala = objetivo.closest('[data-sala]');
            if (botonSala) {
                this.#accionSala(botonSala.dataset.sala);
                return;
            }

            const botonMejora = objetivo.closest('[data-mejora]');
            if (botonMejora) {
                this.#acciones.alElegirMejora?.(botonMejora.dataset.mejora);
                return;
            }

            const botonModo = objetivo.closest('[data-modo]');
            if (botonModo) {
                const modo = botonModo.dataset.modo;
                if (modo === 'online-host' || modo === 'online-invitado') {
                    this.#acciones.alElegirModoOnline?.(modo);
                } else {
                    this.seleccionarModo(modo);
                }
                return;
            }

            const botonMenu = objetivo.closest('[data-menu]');
            if (!botonMenu) {
                this.#cerrarPanelAudioSiCorresponde(objetivo);
                return;
            }

            switch (botonMenu.dataset.menu) {
                case 'jugar':
                    this.#acciones.alElegirNivel?.(
                        botonMenu.dataset.nivel ?? 'bosque',
                        this.#modoSeleccionado
                    );
                    break;
                case 'reanudar':
                    this.#acciones.alReanudar?.();
                    break;
                case 'menu':
                    this.#acciones.alVolverAlMenu?.();
                    break;
                case 'reintentar':
                    this.#acciones.alReintentar?.();
                    break;
                case 'reconectar':
                    this.#acciones.alReconectar?.();
                    break;
                case 'continuar':
                    this.#acciones.alContinuar?.();
                    break;
                case 'pausa':
                    this.#acciones.alPausar?.();
                    break;
                case 'sonido':
                    this.#acciones.alAlternarSonido?.();
                    break;
                case 'ajustes':
                    this.#alternarPanelAudio();
                    break;
                default:
                    break;
            }

            this.#cerrarPanelAudioSiCorresponde(objetivo);
        }, { signal });

        document.addEventListener('input', (evento) => {
            const entrada = evento.target;
            if (!(entrada instanceof HTMLInputElement) || !entrada.dataset.audio) {
                return;
            }

            const canal = entrada.dataset.audio;
            const porcentaje = Number(entrada.value);

            this.#acciones.alCambiarVolumen?.(canal, porcentaje / 100);
            this.#actualizarSalidaAudio(canal, porcentaje);
        }, { signal });

        // La pista de apuntado desaparece en cuanto el jugador toca el campo.
        document.getElementById('juego')?.addEventListener('pointerdown', () => {
            this.#ocultarPistaApuntado();
        }, { signal });
    }

    /** Muestra la pista táctil de apuntado y la oculta a los 3 segundos. */
    mostrarPistaApuntado() {
        const pista = this.#elementos.pistaApuntado;
        if (!pista) {
            return;
        }

        pista.classList.remove('oculta');
        clearTimeout(this.#temporizadorPista);
        this.#temporizadorPista = setTimeout(() => this.#ocultarPistaApuntado(), 3000);
    }

    #ocultarPistaApuntado() {
        clearTimeout(this.#temporizadorPista);
        this.#elementos.pistaApuntado?.classList.add('oculta');
    }

    #alternarPanelAudio(forzar = null) {
        const panel = this.#elementos.panelAudio;
        if (!panel) {
            return;
        }

        const abrir = forzar === null
            ? panel.classList.contains('oculto')
            : Boolean(forzar);

        panel.classList.toggle('oculto', !abrir);
        this.#elementos.botonAjustes?.setAttribute('aria-expanded', String(abrir));
    }

    #cerrarPanelAudioSiCorresponde(objetivo) {
        const panel = this.#elementos.panelAudio;
        const abierto = panel && !panel.classList.contains('oculto');

        if (
            abierto &&
            !objetivo.closest('#panel-audio') &&
            !objetivo.closest('#boton-ajustes')
        ) {
            this.#alternarPanelAudio(false);
        }
    }

    #actualizarSalidaAudio(canal, porcentaje) {
        const salida = this.#elementos.salidasAudio?.get(canal);
        if (salida) {
            salida.textContent = `${Math.round(porcentaje)}%`;
        }
    }

    /**
     * Marca el modo de juego elegido en el menú.
     * @param {'supervivencia'|'duelo'} modo
     */
    seleccionarModo(modo) {
        this.#modoSeleccionado = modo === 'duelo' || modo === 'coop'
            ? modo
            : 'supervivencia';

        for (const boton of document.querySelectorAll('[data-modo]')) {
            const activo = boton.dataset.modo === this.#modoSeleccionado;
            boton.classList.toggle('activo', activo);
            boton.setAttribute('aria-pressed', String(activo));
        }
    }

    /**
     * Genera un botón por mapa disponible en el menú principal.
     * @param {Array<{id: string, nombre?: string}>} niveles
     */
    configurarMapas(niveles = []) {
        const contenedor = document.getElementById('acciones-mapa');
        if (!contenedor) {
            return;
        }

        contenedor.replaceChildren();

        for (const nivel of niveles) {
            if (!nivel || typeof nivel.id !== 'string') {
                continue;
            }

            const boton = document.createElement('button');
            boton.type = 'button';
            boton.className = 'boton-menu';
            boton.dataset.menu = 'jugar';
            boton.dataset.nivel = nivel.id;
            boton.textContent = `Jugar · ${nivel.nombre ?? nivel.id}`;
            contenedor.appendChild(boton);
        }
    }

    /**
     * Carga el selector de mapas de la sala online.
     * @param {Array<{id: string, nombre?: string}>} niveles
     */
    configurarNivelesSala(niveles = []) {
        const select = this.#elementosSala.nivel;
        if (!select) {
            return;
        }

        select.replaceChildren();

        for (const nivel of niveles) {
            if (!nivel || typeof nivel.id !== 'string') {
                continue;
            }

            const opcion = document.createElement('option');
            opcion.value = nivel.id;
            opcion.textContent = nivel.nombre ?? nivel.id;
            select.appendChild(opcion);
        }
    }

    /** @returns {string} id del mapa elegido en la sala */
    nivelSalaSeleccionado() {
        return this.#elementosSala.nivel?.value ?? '';
    }

    /**
     * Refleja el estado de la sala online.
     * @param {{estado?: string, rol?: string|null, oferta?: string, respuesta?: string, mensaje?: string, latencia?: number}} vista
     */
    mostrarSala(vista = {}) {
        const estado = typeof vista.estado === 'string' ? vista.estado : 'inactiva';
        const rol = vista.rol === 'invitado' ? 'invitado' : 'host';
        const elementos = this.#elementosSala;

        if (elementos.titulo) {
            elementos.titulo.textContent = rol === 'invitado' ? 'SALA · INVITADO' : 'SALA · ANFITRIÓN';
        }

        if (elementos.estado) {
            elementos.estado.dataset.estado = estado;
            elementos.estado.textContent = TEXTO_ESTADO_SALA[estado] ?? estado;
        }

        if (elementos.latencia) {
            const latencia = Number.isFinite(vista.latencia) ? Math.round(vista.latencia) : 0;
            const visible = estado === 'conectada';
            elementos.latencia.classList.toggle('oculto', !visible);
            elementos.latencia.textContent = `Ping ${latencia} ms`;
        }

        if (elementos.mensaje) {
            elementos.mensaje.textContent = typeof vista.mensaje === 'string' ? vista.mensaje : '';
        }

        if (elementos.oferta && typeof vista.oferta === 'string') {
            elementos.oferta.value = vista.oferta;
        }

        if (elementos.respuesta && typeof vista.respuesta === 'string') {
            elementos.respuesta.value = vista.respuesta;
        }

        elementos.bloqueHost?.classList.toggle('oculto', rol !== 'host');
        elementos.bloqueInvitado?.classList.toggle('oculto', rol !== 'invitado');
        elementos.bloqueNivel?.classList.toggle('oculto', rol !== 'host');

        if (elementos.botonIniciar) {
            elementos.botonIniciar.disabled = !(estado === 'conectada' && rol === 'host');
        }

        this.#mostrar('sala');
    }

    /**
     * Muestra u oculta el botón de reconexión en la pantalla de fin
     * (cuando se pierde la conexión en plena partida).
     * @param {boolean} visible
     */
    mostrarReconectar(visible) {
        this.#elementosSala.botonReconectarFin?.classList.toggle('oculto', !visible);
        this.#elementosSala.botonReintentar?.classList.toggle('oculto', Boolean(visible));
    }

    #accionSala(accion) {
        switch (accion) {
            case 'crear':
                this.#acciones.alCrearSala?.();
                break;
            case 'unirse':
                this.#acciones.alUnirseSala?.(this.#elementosSala.ofertaEntrada?.value ?? '');
                break;
            case 'conectar':
                this.#acciones.alConectarSala?.(this.#elementosSala.respuestaEntrada?.value ?? '');
                break;
            case 'iniciar':
                this.#acciones.alIniciarPartidaOnline?.();
                break;
            case 'reconectar':
                this.#acciones.alReconectarSala?.();
                break;
            case 'cancelar':
                this.#acciones.alCancelarSala?.();
                break;
            case 'copiar-oferta':
                this.#copiarCodigo(this.#elementosSala.oferta);
                break;
            case 'copiar-respuesta':
                this.#copiarCodigo(this.#elementosSala.respuesta);
                break;
            default:
                break;
        }
    }

    /**
     * Copia el contenido de un textarea al portapapeles y lo confirma con un
     * destello verde en el propio campo.
     * @param {HTMLTextAreaElement|null|undefined} campo
     */
    #copiarCodigo(campo) {
        if (!campo || !campo.value) {
            return;
        }

        const confirmar = () => {
            campo.classList.add('copiado');
            clearTimeout(this.#temporizadorCopia);
            this.#temporizadorCopia = setTimeout(() => {
                campo.classList.remove('copiado');
            }, 1600);
        };

        if (navigator.clipboard?.writeText) {
            navigator.clipboard.writeText(campo.value).then(confirmar).catch(() => {
                campo.select();
            });
            return;
        }

        campo.select();
    }

    mostrarMenu() {
        this.#mostrar('menu');
    }

    mostrarPausa() {
        this.#mostrar('pausa');
    }

    mostrarFin(titulo, resumen) {
        if (this.#elementos.tituloFin) {
            this.#elementos.tituloFin.textContent = titulo;
        }
        if (this.#elementos.resumenFin) {
            this.#elementos.resumenFin.textContent = resumen;
        }
        this.mostrarReconectar(false);
        this.#mostrar('fin');
    }

    /**
     * Muestra las mejoras disponibles. Si no queda ninguna, ofrece continuar.
     * @param {Array<{tipo: string, nombre: string, descripcion: string, nivel: number, maximo: number}>} opciones
     */
    mostrarMejoras(opciones = []) {
        const contenedor = this.#elementos.opcionesMejoras;

        if (contenedor) {
            contenedor.replaceChildren();

            if (opciones.length === 0) {
                contenedor.appendChild(this.#crearBotonContinuar());
            } else {
                for (const opcion of opciones) {
                    contenedor.appendChild(this.#crearBotonMejora(opcion));
                }
            }
        }

        this.#mostrar('mejoras');
    }

    ocultarTodo() {
        this.#mostrar(null);
    }

    /**
     * Refleja los ajustes de audio en los controles del HUD.
     * @param {{general?: number, musica?: number, efectos?: number, silenciado?: boolean}} ajustes
     */
    actualizarAjustesAudio(ajustes = {}) {
        for (const entrada of this.#elementos.entradasAudio ?? []) {
            const canal = entrada.dataset.audio;
            if (!Number.isFinite(ajustes[canal])) {
                continue;
            }

            const porcentaje = Math.round(ajustes[canal] * 100);
            entrada.value = String(porcentaje);
            this.#actualizarSalidaAudio(canal, porcentaje);
        }

        this.actualizarSonido(Boolean(ajustes.silenciado));
    }

    /**
     * Refleja el estado de silencio en el botón del HUD.
     * @param {boolean} silenciado
     */
    actualizarSonido(silenciado) {
        const boton = this.#elementos.botonSonido;
        if (!boton) {
            return;
        }

        if (this.#elementos.iconoSonido) {
            this.#elementos.iconoSonido.src = silenciado ? RUTA_SONIDO_OFF : RUTA_SONIDO_ON;
        }
        boton.setAttribute(
            'aria-label',
            silenciado ? 'Activar sonido' : 'Silenciar sonido'
        );
        boton.classList.toggle('silenciado', Boolean(silenciado));
    }

    #crearBotonMejora(opcion) {
        const boton = document.createElement('button');
        boton.type = 'button';
        boton.className = 'boton-mejora';
        boton.dataset.mejora = opcion.tipo;

        const nombre = document.createElement('strong');
        nombre.textContent = opcion.nombre;

        const descripcion = document.createElement('span');
        descripcion.textContent = opcion.descripcion;

        const nivel = document.createElement('small');
        nivel.textContent = `Nivel ${opcion.nivel} → ${opcion.nivel + 1} de ${opcion.maximo}`;

        boton.append(nombre, descripcion, nivel);
        return boton;
    }

    #crearBotonContinuar() {
        const boton = document.createElement('button');
        boton.type = 'button';
        boton.className = 'boton-menu';
        boton.dataset.menu = 'continuar';
        boton.textContent = 'Continuar';
        return boton;
    }

    #mostrar(clave) {
        for (const [nombre, pantalla] of Object.entries(this.#pantallas)) {
            if (!pantalla || !pantalla.classList) {
                continue;
            }
            pantalla.classList.toggle('oculta', nombre !== clave);
        }

        this.#contenedor?.classList.toggle('con-pantalla', Boolean(clave));
    }

    /** Libera los listeners registrados. */
    destruir() {
        clearTimeout(this.#temporizadorPista);
        clearTimeout(this.#temporizadorCopia);
        this.#controladorEventos.abort();
    }
}
