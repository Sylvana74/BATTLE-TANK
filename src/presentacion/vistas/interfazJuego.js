import { idiomaApp } from '../../i18n/idiomaNavegador.js';
import { dibujarQr } from './codigoQr.js';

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
    #dificultad;
    #apuntado;
    #qrDibujado;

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
        this.#dificultad = 'normal';
        this.#apuntado = 'manual';
        this.#qrDibujado = '';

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
            qrBloque: document.getElementById('sala-qr-bloque'),
            qr: document.getElementById('sala-qr'),
            botonCompartir: document.querySelector('[data-sala="compartir"]'),
            dificultad: document.getElementById('sala-dificultad'),
            bloqueDificultad: document.getElementById('sala-bloque-dificultad'),
            botonUnirse: document.querySelector('[data-sala="unirse"]'),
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
            avisoRed: document.getElementById('aviso-red'),
            avisoTutorial: document.getElementById('aviso-tutorial'),
            tituloTutorial: document.getElementById('aviso-tutorial-paso'),
            textoTutorial: document.getElementById('aviso-tutorial-texto'),
            descripcionDificultad: document.getElementById('descripcion-dificultad'),
            entradasAudio: Array.from(document.querySelectorAll('[data-audio]')),
            salidasAudio: new Map(
                Array.from(document.querySelectorAll('[data-audio-valor]'))
                    .map((elemento) => [elemento.dataset.audioValor, elemento])
            )
        };

        this.#aplicarTextosEstaticos();
        this.#bajaIdioma = this.#idioma.suscribir(() => this.#actualizarIdioma());
        this.#vincularEventos();
        this.#contenedor?.classList.add('listo');
    }

    #vincularEventos() {
        const { signal } = this.#controladorEventos;

        this.#elementosSala.dificultad?.addEventListener('change', (evento) => {
            this.#acciones.alElegirDificultad?.(evento.currentTarget.value);
        }, { signal });

        this.#elementosSala.codigoEntrada?.addEventListener('keydown', (evento) => {
            if (evento.key === 'Enter') {
                evento.preventDefault();
                this.#acciones.alUnirseSala?.(evento.currentTarget.value);
            }
        }, { signal });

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

            const botonApuntado = objetivo.closest('[data-apuntado]');
            if (botonApuntado) {
                this.#acciones.alElegirApuntado?.(botonApuntado.dataset.apuntado);
                return;
            }

            const botonDificultad = objetivo.closest('[data-dificultad]');
            if (botonDificultad) {
                this.#acciones.alElegirDificultad?.(botonDificultad.dataset.dificultad);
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
                        botonMenu.dataset.nivel ?? '',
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
            if (!(entrada instanceof HTMLInputElement) || !entrada.dataset.audio) {
                return;
            }

            const canal = entrada.dataset.audio;
            const porcentaje = Number(entrada.value);

            this.#acciones.alCambiarVolumen?.(canal, porcentaje / 100);
            this.#actualizarSalidaAudio(canal, porcentaje);
        }, { signal });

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
        this.#renderizarDificultad();

        if (this.#pantallaActual === 'mejoras') {
            this.#renderizarMejoras();
        }
        if (this.#pantallaActual === 'fin') {
            this.#renderizarFin();
        }

        this.#reflejarSonido();
    }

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

    seleccionarModo(modo) {
        this.#modoSeleccionado = modo === 'duelo' || modo === 'coop' || modo === 'tutorial'
            ? modo
            : 'supervivencia';

        for (const boton of document.querySelectorAll('[data-modo]')) {
            const activo = boton.dataset.modo === this.#modoSeleccionado;
            boton.classList.toggle('activo', activo);
            boton.setAttribute('aria-pressed', String(activo));
        }
    }

    seleccionarApuntado(valor) {
        this.#apuntado = valor === 'auto' ? 'auto' : 'manual';
        for (const boton of document.querySelectorAll('[data-apuntado]')) {
            const activo = boton.dataset.apuntado === this.#apuntado;
            boton.classList.toggle('activo', activo);
            boton.setAttribute('aria-pressed', String(activo));
        }
    }

    seleccionarDificultad(valor) {
        this.#dificultad = typeof valor === 'string' ? valor : 'normal';
        this.#renderizarDificultad();
    }

    #renderizarDificultad() {
        for (const boton of document.querySelectorAll('[data-dificultad]')) {
            const activo = boton.dataset.dificultad === this.#dificultad;
            boton.classList.toggle('activo', activo);
            boton.setAttribute('aria-pressed', String(activo));
        }

        if (this.#elementosSala.dificultad) {
            this.#elementosSala.dificultad.value = this.#dificultad;
        }

        if (this.#elementos.descripcionDificultad) {
            this.#elementos.descripcionDificultad.textContent = this.#idioma.t(`dificultad.descripcion.${this.#dificultad}`);
        }
    }

    mostrarPasoTutorial(paso) {
        const { avisoTutorial, tituloTutorial, textoTutorial } = this.#elementos;
        if (!avisoTutorial) {
            return;
        }
        avisoTutorial.classList.toggle('oculto', !paso);
        if (!paso) {
            return;
        }
        if (tituloTutorial && tituloTutorial.textContent !== paso.titulo) {
            tituloTutorial.textContent = paso.titulo;
        }
        if (textoTutorial && textoTutorial.textContent !== paso.texto) {
            textoTutorial.textContent = paso.texto;
        }
    }

    mostrarAvisoRed(visible) {
        this.#elementos.avisoRed?.classList.toggle('oculto', !visible);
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

    configurarNivelesSala(niveles = []) {
        this.#nivelesSala = Array.isArray(niveles)
            ? niveles.filter((nivel) => nivel && typeof nivel.id === 'string')
            : [];
        this.#renderizarNivelesSala();
    }

    nivelSalaSeleccionado() {
        return this.#elementosSala.nivel?.value ?? '';
    }

    mostrarSala(vista = {}) {
        const estado = typeof vista.estado === 'string' ? vista.estado : 'inactiva';
        const rol = vista.rol === 'invitado' ? 'invitado' : 'host';
        const elementos = this.#elementosSala;

        this.#vistaSala = { ...vista, estado, rol };

        if (elementos.codigo) {
            elementos.codigo.textContent = rol === 'host' && typeof vista.codigo === 'string' ? vista.codigo : '';
        }

        if (elementos.codigoEntrada && rol === 'invitado' && vista.codigo && !elementos.codigoEntrada.value) {
            elementos.codigoEntrada.value = vista.codigo;
        }

        this.#renderizarInvitacion();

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
            const ping = this.#idioma.t('sala.ping', { ms: latencia });
            elementos.latencia.textContent = vista.red === 'respaldo'
                ? `${ping} · ${this.#idioma.t('sala.redRespaldo')}`
                : ping;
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
        elementos.bloqueDificultad?.classList.toggle('oculto', rol !== 'host');

        if (elementos.botonIniciar) {
            elementos.botonIniciar.disabled = !(estado === 'conectada' && rol === 'host');
        }

        if (elementos.botonUnirse) {
            elementos.botonUnirse.disabled = estado === 'conectando' || estado === 'conectada';
        }
    }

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
                this.#acciones.alUnirseSala?.(this.#elementosSala.codigoEntrada?.value ?? '');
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
            case 'copiar-codigo':
                this.#copiar(this.#vistaSala?.codigo ?? '');
                break;
            case 'copiar-enlace':
                this.#copiar(this.#enlaceInvitacion());
                break;
            case 'compartir':
                this.#compartir();
                break;
            default:
                break;
        }
    }

    #renderizarInvitacion() {
        const { qr, qrBloque, botonCompartir } = this.#elementosSala;
        const vista = this.#vistaSala;
        const enlace = vista?.rol === 'host' && vista.estado !== 'error' ? this.#enlaceInvitacion() : '';

        if (enlace !== this.#qrDibujado) {
            this.#qrDibujado = enlace;
            const dibujado = enlace ? dibujarQr(qr, enlace) : false;
            qrBloque?.classList.toggle('oculto', !dibujado);
        }

        botonCompartir?.classList.toggle('oculto', !enlace || typeof navigator.share !== 'function');
    }

    #compartir() {
        const url = this.#enlaceInvitacion();
        if (!url || typeof navigator.share !== 'function') {
            this.#copiar(url);
            return;
        }

        navigator.share({
            title: 'Battle Tank',
            text: this.#idioma.t('sala.host.textoInvitacion', { codigo: this.#vistaSala?.codigo ?? '' }),
            url
        }).catch(() => {});
    }

    #enlaceInvitacion() {
        const codigo = this.#vistaSala?.codigo;
        if (!codigo) {
            return '';
        }
        const url = new URL(window.location.href);
        url.search = '';
        url.hash = '';
        url.searchParams.set('unirse', codigo);
        return url.toString();
    }

    #copiar(texto) {
        const campo = this.#elementosSala.codigo;
        if (!texto || !navigator.clipboard?.writeText) {
            return;
        }

        navigator.clipboard.writeText(texto).then(() => {
            campo?.classList.add('copiado');
            clearTimeout(this.#temporizadorCopia);
            this.#temporizadorCopia = setTimeout(() => campo?.classList.remove('copiado'), 1600);
        }).catch(() => {});
    }

    mostrarMenu() {
        this.#mostrar('menu');
    }

    mostrarPausa() {
        this.#mostrar('pausa');
    }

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

    destruir() {
        clearTimeout(this.#temporizadorPista);
        clearTimeout(this.#temporizadorCopia);
        this.#bajaIdioma?.();
        this.#bajaIdioma = null;
        this.#controladorEventos.abort();
    }
}
