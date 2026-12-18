import { ANCHO_MUNDO, ALTO_MUNDO } from '../../configuracionJuego.js';
import {
    TAMANO_MINIMAPA_COMPACTO,
    TAMANO_MINIMAPA_ESCRITORIO,
    esDisposicionCompacta,
    tamanoMinimapa
} from './disposicionHud.js';

export {
    TAMANO_MINIMAPA_COMPACTO,
    TAMANO_MINIMAPA_ESCRITORIO,
    esDisposicionCompacta,
    tamanoMinimapa
};

export const MARGEN_MINIMAPA = 5;

export const COLORES_MINIMAPA = Object.freeze({
    jugador: '#46c8ff',
    aliado: '#a9e9ff',
    enemigo: '#ff5252',
    objetivo: '#ffd34d',
    powerUpVerde: '#5ad46a',
    powerUpDorado: '#ffb347',
    muro: 'rgba(157, 180, 200, 0.55)',
    contorno: 'rgba(70, 200, 255, 0.42)',
    fondoMapa: 'rgba(11, 18, 32, 0.18)'
});

export function colorPowerUp(tipo = '') {
    return tipo === 'triple' || tipo === 'escudo'
        ? COLORES_MINIMAPA.powerUpDorado
        : COLORES_MINIMAPA.powerUpVerde;
}

function esActivo(item) {
    return Boolean(item) &&
        typeof item === 'object' &&
        item.activo !== false &&
        item.visible !== false &&
        item.destruido !== true;
}

function tienePunto(item) {
    return esActivo(item) &&
        Number.isFinite(item.x) &&
        Number.isFinite(item.y);
}

function limitar(valor, minimo, maximo) {
    return Math.min(maximo, Math.max(minimo, valor));
}

export function proyectarPuntoMinimapa(punto, modelo) {
    const mundo = modelo?.mundo ?? {};
    const anchoMundo = Number.isFinite(mundo.anchoMundo) && mundo.anchoMundo > 0
        ? mundo.anchoMundo
        : ANCHO_MUNDO;
    const altoMundo = Number.isFinite(mundo.altoMundo) && mundo.altoMundo > 0
        ? mundo.altoMundo
        : ALTO_MUNDO;
    const x = limitar(Number(punto?.x) || 0, 0, anchoMundo);
    const y = limitar(Number(punto?.y) || 0, 0, altoMundo);

    return {
        x: mundo.x + x * mundo.escala,
        y: mundo.y + y * mundo.escala
    };
}

export function crearModeloMinimapa(datos = {}, tamano = TAMANO_MINIMAPA_ESCRITORIO) {
    const lado = Number.isFinite(tamano) && tamano > 0
        ? tamano
        : TAMANO_MINIMAPA_ESCRITORIO;
    const mundoAncho = Number.isFinite(datos?.mundo?.ancho) && datos.mundo.ancho > 0
        ? datos.mundo.ancho
        : ANCHO_MUNDO;
    const mundoAlto = Number.isFinite(datos?.mundo?.alto) && datos.mundo.alto > 0
        ? datos.mundo.alto
        : ALTO_MUNDO;
    const margen = Math.min(MARGEN_MINIMAPA, lado * 0.08);
    const escala = Math.min(
        (lado - margen * 2) / mundoAncho,
        (lado - margen * 2) / mundoAlto
    );
    const anchoDibujado = mundoAncho * escala;
    const altoDibujado = mundoAlto * escala;

    const modelo = {
        ancho: lado,
        alto: lado,
        mundo: {
            x: (lado - anchoDibujado) / 2,
            y: (lado - altoDibujado) / 2,
            ancho: anchoDibujado,
            alto: altoDibujado,
            anchoMundo: mundoAncho,
            altoMundo: mundoAlto,
            escala
        },
        muros: [],
        powerUps: [],
        enemigos: [],
        jugadores: [],
        objetivo: null
    };

    const radioJugador = Math.max(2, lado * 0.025);
    const radioEnemigo = Math.max(1.8, lado * 0.021);
    const radioPowerUp = Math.max(1.5, lado * 0.019);

    const listaMuros = Array.isArray(datos?.muros) ? datos.muros : [];
    for (const muro of listaMuros) {
        if (!tienePunto(muro)) {
            continue;
        }
        const punto = proyectarPuntoMinimapa(muro, modelo);
        const radioMundo = Number.isFinite(muro.radio) && muro.radio > 0 ? muro.radio : 24;
        modelo.muros.push({
            x: punto.x,
            y: punto.y,
            radio: limitar(radioMundo * escala, 1, 4)
        });
    }

    const listaPowerUps = Array.isArray(datos?.powerUps) ? datos.powerUps : [];
    for (const powerUp of listaPowerUps) {
        if (!tienePunto(powerUp)) {
            continue;
        }
        const punto = proyectarPuntoMinimapa(powerUp, modelo);
        const tipo = typeof powerUp.tipo === 'string' ? powerUp.tipo : '';
        modelo.powerUps.push({
            x: punto.x,
            y: punto.y,
            tipo,
            color: colorPowerUp(tipo),
            radio: radioPowerUp
        });
    }

    const listaEnemigos = Array.isArray(datos?.enemigos) ? datos.enemigos : [];
    for (const enemigo of listaEnemigos) {
        if (!tienePunto(enemigo)) {
            continue;
        }
        const punto = proyectarPuntoMinimapa(enemigo, modelo);
        modelo.enemigos.push({
            x: punto.x,
            y: punto.y,
            color: COLORES_MINIMAPA.enemigo,
            radio: radioEnemigo
        });
    }

    const listaJugadores = Array.isArray(datos?.jugadores) ? datos.jugadores : [];
    for (const jugador of listaJugadores) {
        if (!tienePunto(jugador)) {
            continue;
        }
        const punto = proyectarPuntoMinimapa(jugador, modelo);
        const esLocal = Boolean(jugador.esLocal);
        modelo.jugadores.push({
            x: punto.x,
            y: punto.y,
            esLocal,
            color: esLocal ? COLORES_MINIMAPA.jugador : COLORES_MINIMAPA.aliado,
            radio: radioJugador
        });
    }

    if (tienePunto(datos?.objetivo)) {
        const punto = proyectarPuntoMinimapa(datos.objetivo, modelo);
        modelo.objetivo = {
            x: punto.x,
            y: punto.y,
            letra: typeof datos.objetivo.letra === 'string' ? datos.objetivo.letra : '',
            radio: Math.max(5, lado * 0.06)
        };
    }

    return modelo;
}

function dibujarObjetivo(ctx, objetivo) {
    ctx.beginPath();
    ctx.arc(objetivo.x, objetivo.y, objetivo.radio, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255, 211, 77, 0.25)';
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = COLORES_MINIMAPA.objetivo;
    ctx.stroke();
    if (objetivo.letra) {
        ctx.fillStyle = COLORES_MINIMAPA.objetivo;
        ctx.font = `bold ${Math.round(objetivo.radio * 1.5)}px Arial, sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(objetivo.letra, objetivo.x, objetivo.y + 0.5);
    }
}

function dibujarPuntos(ctx, puntos) {
    for (const punto of puntos) {
        ctx.beginPath();
        ctx.arc(punto.x, punto.y, punto.radio, 0, Math.PI * 2);
        ctx.fillStyle = punto.color;
        ctx.fill();
    }
}

export function dibujarMinimapa(ctx, modelo) {
    if (!ctx || !modelo || !modelo.mundo) {
        return;
    }

    ctx.clearRect(0, 0, modelo.ancho, modelo.alto);

    const mundo = modelo.mundo;
    ctx.fillStyle = COLORES_MINIMAPA.fondoMapa;
    ctx.fillRect(mundo.x, mundo.y, mundo.ancho, mundo.alto);

    ctx.strokeStyle = COLORES_MINIMAPA.contorno;
    ctx.lineWidth = 1;
    ctx.strokeRect(mundo.x, mundo.y, mundo.ancho, mundo.alto);

    for (const muro of modelo.muros) {
        ctx.beginPath();
        ctx.arc(muro.x, muro.y, muro.radio, 0, Math.PI * 2);
        ctx.fillStyle = COLORES_MINIMAPA.muro;
        ctx.fill();
    }

    dibujarPuntos(ctx, modelo.powerUps);
    dibujarPuntos(ctx, modelo.enemigos);
    if (modelo.objetivo) {
        dibujarObjetivo(ctx, modelo.objetivo);
    }

    for (const jugador of modelo.jugadores) {
        ctx.beginPath();
        ctx.arc(jugador.x, jugador.y, jugador.radio, 0, Math.PI * 2);
        ctx.fillStyle = jugador.color;
        ctx.fill();
        if (jugador.esLocal) {
            ctx.lineWidth = 1;
            ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
            ctx.stroke();
        }
    }
}
