import { idiomaApp } from '../../i18n/idiomaNavegador.js';
import { crearEnlaceSala, normalizarCodigoSala } from '../../infraestructura/red/codigoSala.js';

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
    #idioma;
    #bajaIdioma;
    #pantallaActual;
    #niveles;
    #nivelesSala;
    #vistaSala;
    #opcionesMejoras;
    #fin;
    #silenciado;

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
        this.#idioma = idiomaApp;
        this.#bajaIdioma = null;
        this.#pantallaActual = null;
        this.#niveles = [];
        this.#nivelesSala = [];
        this.#vistaSala = null;
        this.#opcionesMejoras = [];
        this.#fin = null;
        this.#silenciado = false;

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
            codigo: document.getElementById('sala-codigo'),
            codigoEntrada: document.getElementById('sala-codigo-entrada'),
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
            botonMenuHud: document.getElementById('boton-menu-hud'),
            menuHud: document.getElementById('menu-hud'),
            opcionAudio: document.getElementById('opcion-audio'),
            panelAjustes: document.getElementById('panel-ajustes'),
            pistaApuntado: document.getElementById('pista-apuntado'),
            avisoCoop: document.getElementById('aviso-coop'),
            entradasAudio: Array.from(document.querySelectorAll('[data-audio]')),
            salidasAudio: new Map(
                Array.from(document.querySelectorAll('[data-audio-valor]'))
                    .map((elemento) => [elemento.dataset.audioValor, elemento])
            )
        };

        this.#aplicarTextosEstaticos();
        this.#bajaIdioma = this.#idioma.suscribir(() => this.#actualizarIdioma());
        this.#vincularEventos();
    }

    #vincularEventos() {
        const { signal } = this.#controladorEventos;

        document.addEventListener('click', (evento) => {
            const objetivo = evento.target instanceof Element ? evento.target : null;
            if (!objetivo) {
                return;
            }

            const botonMenuHud = objetivo.closest('#boton-menu-hud');
            const opcionMenuHud = objetivo.closest('#menu-hud [data-menu]');
            const dentroAjustes = Boolean(objetivo.closest('#panel-ajustes'));

            if (
                !objetivo.closest('#menu-hud') &&
                !botonMenuHud &&
                !dentroAjustes
            ) {
                this.#alternarMenuHud(false);
                this.#alternarPanelAjustes(false);
            }

            if (botonMenuHud) {
                this.#alternarMenuHud(!this.#menuHudAbierto());
                this.#alternarPanelAjustes(false);
                return;
            }

            if (opcionMenuHud) {
                this.#alternarMenuHud(false);
                const accion = opcionMenuHud.dataset.menu;

                if (accion === 'ajustes') {
                    this.#alternarPanelAjustes(true);
                } else if (accion === 'sonido') {
                    this.#alternarPanelAjustes(false);
                    this.#acciones.alAlternarSonido?.();
                } else if (accion === 'pausa') {
                    this.#alternarPanelAjustes(false);
                    this.#acciones.alPausar?.();
                }
                return;
            }

            const botonIdioma = objetivo.closest('[data-idioma]');
            if (botonIdioma) {
                this.#idioma.cambiarIdioma(botonIdioma.dataset.idioma);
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

            const botonCoop = objetivo.closest('[data-coop]');
            if (botonCoop) {
                this.#accionCoop(botonCoop.dataset.coop);
                return;
            }

            const botonModo = objetivo.closest('[data-modo]');
            if (botonModo) {
                const modo = botonModo.dataset.modo;

                if (modo === 'coop' && this.#esTactilSinTeclado()) {
                    this.#mostrarAvisoCoop();
                    return;
                }

                if (modo === 'online-host' || modo === 'online-invitado') {
                    this.#ocultarAvisoCoop();
                    this.#acciones.alElegirModoOnline?.(modo);
                } else {
                    this.#ocultarAvisoCoop();
                    this.seleccionarModo(modo);
                }
                return;
            }

            const botonMenu = objetivo.closest('[data-menu]');
            if (!botonMenu) {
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
                    this.#alternarPanelAjustes();
                    break;
                default:
                    break;
            }
        }, { signal });

        document.addEventListener('keydown', (evento) => {
            if (evento.key !== 'Escape') {
                return;
            }
            if (!this.#menuHudAbierto() && !this.#panelAjustesAbierto()) {
                return;
            }

            evento.preventDefault();
            evento.stopImmediatePropagation();
            this.#alternarMenuHud(false);
            this.#alternarPanelAjustes(false);
        }, { signal });

        document.addEventListener('input', (evento) => {
            const entrada = evento.target;

            if (entrada instanceof HTMLInputElement && entrada.id === 'sala-codigo-entrada') {
                const limpio = normalizarCodigoSala(entrada.value).slice(0, 6);
                if (entrada.value !== limpio) {
                    entrada.value = limpio;
                }
                return;
            }

            if (!(entrada instanceof HTMLInputElement) || !entrada.dataset.audio) {
                return;
            }

            const canal = entrada.dataset.audio;
            const porcentaje = Number(entrada.value);

            this.#acciones.alCambiarVolumen?.(canal, porcentaje / 100);
            this.#actualizarSalidaAudio(canal, porcentaje);
        }, { signal });

        document.addEventListener('keydown', (evento) => {
            if (evento.key !== 'Enter' || evento.target?.id !== 'sala-codigo-entrada') {
                return;
            }

            evento.preventDefault();
            this.#accionSala('unirse-codigo');
        }, { signal });

        // La pista desaparece con el primer toque en cualquier control.
        this.#contenedor?.addEventListener('pointerdown', () => {
            this.#ocultarPistaApuntado();
        }, { signal });
    }

    #aplicarTextosEstaticos() {
        const alcance = this.#contenedor ?? document;

        for (const elemento of alcance.querySelectorAll('[data-i18n]')) {
            elemento.textContent = this.#idioma.t(elemento.dataset.i18n);
        }

        for (const elemento of alcance.querySelectorAll('[data-i18n-aria-label]')) {
            elemento.setAttribute('aria-label', this.#idioma.t(elemento.dataset.i18nAriaLabel));
        }

        for (const elemento of alcance.querySelectorAll('[data-i18n-placeholder]')) {
            elemento.setAttribute('placeholder', this.#idioma.t(elemento.dataset.i18nPlaceholder));
        }

        for (const elemento of alcance.querySelectorAll('[data-i18n-title]')) {
            elemento.setAttribute('title', this.#idioma.t(elemento.dataset.i18nTitle));
        }

        for (const boton of alcance.querySelectorAll('[data-idioma]')) {
            const activo = boton.dataset.idioma === this.#idioma.idioma;
            boton.classList.toggle('activo', activo);
            boton.setAttribute('aria-pressed', String(activo));
        }
    }

    #actualizarIdioma() {
        this.#aplicarTextosEstaticos();
        this.#renderizarMapas();
        this.#renderizarNivelesSala();
        this.#renderizarTextosSala();

        if (this.#pantallaActual === 'mejoras') {
            this.#renderizarMejoras();
        }
        if (this.#pantallaActual === 'fin') {
            this.#renderizarFin();
        }

        this.#reflejarSonido();
    }

    /** Muestra la pista táctil de controles y la oculta a los 4 segundos. */
    mostrarPistaApuntado() {
        const pista = this.#elementos.pistaApuntado;
        if (!pista) {
            return;
        }

        pista.classList.remove('oculta');
        clearTimeout(this.#temporizadorPista);
        this.#temporizadorPista = setTimeout(() => this.#ocultarPistaApuntado(), 4000);
    }

    #ocultarPistaApuntado() {
        clearTimeout(this.#temporizadorPista);
        this.#elementos.pistaApuntado?.classList.add('oculta');
    }

    #esTactilSinTeclado() {
        const tactil = window.matchMedia?.('(pointer: coarse) and (hover: none)');
        const punteroFino = window.matchMedia?.('(any-pointer: fine)');

        return Boolean(tactil?.matches && !punteroFino?.matches);
    }

    #mostrarAvisoCoop() {
        this.#elementos.avisoCoop?.classList.remove('oculta');
    }

    #ocultarAvisoCoop() {
        this.#elementos.avisoCoop?.classList.add('oculta');
    }

    #accionCoop(accion) {
        if (accion === 'jugar') {
            this.seleccionarModo('coop');
        }

        this.#ocultarAvisoCoop();
    }

    #menuHudAbierto() {
        const menu = this.#elementos.menuHud;
        return Boolean(menu && !menu.classList.contains('oculto'));
    }

    #panelAjustesAbierto() {
        const panel = this.#elementos.panelAjustes;
        return Boolean(panel && !panel.classList.contains('oculto'));
    }

    #alternarMenuHud(forzar = null) {
        const menu = this.#elementos.menuHud;
        const boton = this.#elementos.botonMenuHud;
        if (!menu) {
            return;
        }

        const abrir = forzar === null
            ? menu.classList.contains('oculto')
            : Boolean(forzar);

        menu.classList.toggle('oculto', !abrir);
        boton?.setAttribute('aria-expanded', String(abrir));
    }

    #alternarPanelAjustes(forzar = null) {
        const panel = this.#elementos.panelAjustes;
        if (!panel) {
            return;
        }

        const abrir = forzar === null
            ? panel.classList.contains('oculto')
            : Boolean(forzar);

        panel.classList.toggle('oculto', !abrir);
        if (abrir) {
            this.#alternarMenuHud(false);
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

    #nombreMapa(nivel) {
        const id = typeof nivel?.id === 'string' ? nivel.id : '';
        return this.#idioma.t(`mapas.${id}`, null, nivel?.nombre ?? id);
    }

    #renderizarMapas() {
        const contenedor = document.getElementById('acciones-mapa');
        if (!contenedor) {
            return;
        }

        contenedor.replaceChildren();

        for (const nivel of this.#niveles) {
            const boton = document.createElement('button');
            boton.type = 'button';
            boton.className = 'boton-menu';
            boton.dataset.menu = 'jugar';
            boton.dataset.nivel = nivel.id;
            boton.textContent = this.#idioma.t('mapas.jugar', { mapa: this.#nombreMapa(nivel) });
            contenedor.appendChild(boton);
        }
    }

    /**
     * Genera un botón por mapa disponible en el menú principal.
     * @param {Array<{id: string, nombre?: string}>} niveles
     */
    configurarMapas(niveles = []) {
        this.#niveles = Array.isArray(niveles)
            ? niveles.filter((nivel) => nivel && typeof nivel.id === 'string')
            : [];
        this.#renderizarMapas();
    }

    #renderizarNivelesSala() {
        const select = this.#elementosSala.nivel;
        if (!select) {
            return;
        }

        const seleccionado = select.value;
        select.replaceChildren();

        for (const nivel of this.#nivelesSala) {
            const opcion = document.createElement('option');
            opcion.value = nivel.id;
            opcion.textContent = this.#nombreMapa(nivel);
            select.appendChild(opcion);
        }

        if (seleccionado && Array.from(select.options).some((opcion) => opcion.value === seleccionado)) {
            select.value = seleccionado;
        }
    }

    /**
     * Carga el selector de mapas de la sala online.
     * @param {Array<{id: string, nombre?: string}>} niveles
     */
    configurarNivelesSala(niveles = []) {
        this.#nivelesSala = Array.isArray(niveles)
            ? niveles.filter((nivel) => nivel && typeof nivel.id === 'string')
            : [];
        this.#renderizarNivelesSala();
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

        this.#vistaSala = { ...vista, estado, rol };

        if (elementos.codigo) {
            elementos.codigo.textContent = typeof vista.codigo === 'string' && vista.codigo.length > 0
                ? vista.codigo
                : '------';
        }

        if (elementos.oferta && typeof vista.oferta === 'string') {
            elementos.oferta.value = vista.oferta;
        }

        if (elementos.respuesta && typeof vista.respuesta === 'string') {
            elementos.respuesta.value = vista.respuesta;
        }

        this.#renderizarTextosSala();
        this.#mostrar('sala');
    }

    #renderizarTextosSala() {
        const vista = this.#vistaSala;
        if (!vista) {
            return;
        }

        const { estado, rol } = vista;
        const elementos = this.#elementosSala;

        if (elementos.titulo) {
            elementos.titulo.textContent = this.#idioma.t(
                rol === 'invitado' ? 'sala.titulo.invitado' : 'sala.titulo.host'
            );
        }

        if (elementos.estado) {
            elementos.estado.dataset.estado = estado;
            elementos.estado.textContent = this.#idioma.t(`sala.estados.${estado}`, null, estado);
        }

        if (elementos.latencia) {
            const latencia = Number.isFinite(vista.latencia) ? Math.round(vista.latencia) : 0;
            const visible = estado === 'conectada';
            elementos.latencia.classList.toggle('oculto', !visible);
            elementos.latencia.textContent = this.#idioma.t('sala.ping', { ms: latencia });
        }

        if (elementos.mensaje) {
            if (typeof vista.mensajeClave === 'string') {
                elementos.mensaje.textContent = this.#idioma.t(
                    vista.mensajeClave,
                    vista.mensajeParams ?? null,
                    typeof vista.mensaje === 'string' ? vista.mensaje : null
                );
            } else {
                elementos.mensaje.textContent = typeof vista.mensaje === 'string' ? vista.mensaje : '';
            }
        }

        elementos.bloqueHost?.classList.toggle('oculto', rol !== 'host');
        elementos.bloqueInvitado?.classList.toggle('oculto', rol !== 'invitado');
        elementos.bloqueNivel?.classList.toggle('oculto', rol !== 'host');

        if (elementos.botonIniciar) {
            elementos.botonIniciar.disabled = !(estado === 'conectada' && rol === 'host');
        }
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
            case 'unirse-codigo':
                this.#acciones.alUnirseSala?.(this.#elementosSala.codigoEntrada?.value ?? '');
                break;
            case 'copiar-codigo':
                this.#copiarTexto(this.#vistaSala?.codigo, this.#elementosSala.codigo);
                break;
            case 'copiar-link':
                this.#copiarTexto(
                    crearEnlaceSala(this.#vistaSala?.codigo ?? '', window.location.href),
                    this.#elementosSala.codigo
                );
                break;
            case 'crear-manual':
                this.#acciones.alCrearSalaManual?.();
                break;
            case 'unirse-manual':
                this.#acciones.alUnirseSalaManual?.(this.#elementosSala.ofertaEntrada?.value ?? '');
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

        this.#copiarTexto(campo.value, campo);
    }

    /**
     * Copia un texto al portapapeles y confirma con un destello en el elemento.
     * @param {string|null|undefined} texto
     * @param {HTMLElement|null|undefined} elemento
     */
    #copiarTexto(texto, elemento) {
        if (!texto || !elemento) {
            return;
        }

        const confirmar = () => {
            elemento.classList.add('copiado');
            clearTimeout(this.#temporizadorCopia);
            this.#temporizadorCopia = setTimeout(() => {
                elemento.classList.remove('copiado');
            }, 1600);
        };

        if (navigator.clipboard?.writeText) {
            navigator.clipboard.writeText(texto).then(confirmar).catch(() => {
                elemento.select?.();
            });
            return;
        }

        elemento.select?.();
    }

    mostrarMenu() {
        this.#mostrar('menu');
    }

    mostrarPausa() {
        this.#mostrar('pausa');
    }

    /**
     * @param {string} tituloClave clave i18n del título
     * @param {{clave: string, params?: object}|string|null} resumen
     */
    mostrarFin(tituloClave, resumen = null) {
        this.#fin = {
            tituloClave,
            resumen: resumen && typeof resumen === 'object' ? { ...resumen } : resumen
        };
        this.#renderizarFin();
        this.mostrarReconectar(false);
        this.#mostrar('fin');
    }

    #renderizarFin() {
        if (!this.#fin) {
            return;
        }

        const { tituloClave, resumen } = this.#fin;

        if (this.#elementos.tituloFin) {
            this.#elementos.tituloFin.textContent = this.#idioma.t(tituloClave);
        }
        if (this.#elementos.resumenFin) {
            if (resumen && typeof resumen === 'object' && typeof resumen.clave === 'string') {
                this.#elementos.resumenFin.textContent = this.#idioma.t(
                    resumen.clave,
                    resumen.params ?? null
                );
            } else {
                this.#elementos.resumenFin.textContent = typeof resumen === 'string' ? resumen : '';
            }
        }
    }

    /**
     * Muestra las mejoras disponibles. Si no queda ninguna, ofrece continuar.
     * @param {Array<{tipo: string, nivel: number, maximo: number, nombre?: string, descripcion?: string}>} opciones
     */
    mostrarMejoras(opciones = []) {
        this.#opcionesMejoras = Array.isArray(opciones) ? opciones.filter(Boolean) : [];
        this.#renderizarMejoras();
        this.#mostrar('mejoras');
    }

    #renderizarMejoras() {
        const contenedor = this.#elementos.opcionesMejoras;
        if (!contenedor) {
            return;
        }

        contenedor.replaceChildren();

        if (this.#opcionesMejoras.length === 0) {
            contenedor.appendChild(this.#crearBotonContinuar());
            return;
        }

        for (const opcion of this.#opcionesMejoras) {
            contenedor.appendChild(this.#crearBotonMejora(opcion));
        }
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
        this.#silenciado = Boolean(silenciado);
        this.#reflejarSonido();
    }

    #reflejarSonido() {
        const opcion = this.#elementos.opcionAudio;
        if (!opcion) {
            return;
        }

        const silenciado = Boolean(this.#silenciado);
        opcion.classList.toggle('silenciado', silenciado);
        opcion.setAttribute(
            'aria-label',
            this.#idioma.t(silenciado ? 'comun.activarSonido' : 'comun.silenciarSonido')
        );
    }

    #crearBotonMejora(opcion) {
        const boton = document.createElement('button');
        boton.type = 'button';
        boton.className = 'boton-mejora';
        boton.dataset.mejora = opcion.tipo;

        const nombre = document.createElement('strong');
        nombre.textContent = this.#idioma.t(
            `mejoras.${opcion.tipo}.nombre`,
            null,
            opcion.nombre ?? opcion.tipo
        );

        const descripcion = document.createElement('span');
        descripcion.textContent = this.#idioma.t(
            `mejoras.${opcion.tipo}.descripcion`,
            null,
            opcion.descripcion ?? ''
        );

        const nivel = document.createElement('small');
        nivel.textContent = this.#idioma.t('mejoras.nivel', {
            nivel: opcion.nivel,
            siguiente: opcion.nivel + 1,
            maximo: opcion.maximo
        });

        boton.append(nombre, descripcion, nivel);
        return boton;
    }

    #crearBotonContinuar() {
        const boton = document.createElement('button');
        boton.type = 'button';
        boton.className = 'boton-menu';
        boton.dataset.menu = 'continuar';
        boton.textContent = this.#idioma.t('mejoras.continuar');
        return boton;
    }

    #mostrar(clave) {
        this.#pantallaActual = clave;
        this.#alternarMenuHud(false);
        this.#alternarPanelAjustes(false);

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
        this.#bajaIdioma?.();
        this.#bajaIdioma = null;
        this.#controladorEventos.abort();
    }
}
