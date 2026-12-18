import { esDisposicionCompacta } from './disposicionHud.js';

export { esDisposicionCompacta, esDisposicionCompacta as esHudCompacto } from './disposicionHud.js';

function numero(valor, defecto = 0) {
    const convertido = Number(valor);
    return Number.isFinite(convertido) ? convertido : defecto;
}

function fijo(valor) {
    return numero(valor).toFixed(0);
}

function entero(valor) {
    return Math.trunc(numero(valor)).toString();
}

function bonificacionesTexto(hud, t) {
    return [
        hud.segundosVelocidad > 0 ? `⚡ ${hud.segundosVelocidad}s` : null,
        hud.segundosTriple > 0 ? `✦ ${hud.segundosTriple}s` : null,
        hud.segundosEscudo > 0 ? `⛨ ${hud.segundosEscudo}s` : null
    ].filter(Boolean).join(' · ');
}

function conRecarga(texto, resumen, t) {
    if (!resumen.recargando) {
        return texto;
    }
    return `${texto} · ${t('hud.recargando')}`;
}

function construirEscritorio(resumen, t, mapa) {
    const hud = resumen.modoHud ?? {};
    const bonificaciones = bonificacionesTexto(hud, t);
    const lineas = [];
    const textoVida = `${fijo(resumen.vidaActual)}/${fijo(resumen.vidaMaxima)}`;

    if (resumen.modo === 'tutorial') {
        lineas.push(
            t('hud.tutorial.linea1', { mapa }),
            conRecarga(
                t('hud.duelo.municion', {
                    actual: resumen.municionActual,
                    maxima: resumen.municionMaxima
                }),
                resumen,
                t
            )
        );
    } else if (resumen.modo === 'duelo') {
        lineas.push(
            t('hud.duelo.linea1', { mapa }),
            conRecarga(
                t('hud.duelo.municion', {
                    actual: resumen.municionActual,
                    maxima: resumen.municionMaxima
                }),
                resumen,
                t
            ),
            t('hud.duelo.jugador', {
                kills: hud.killsJugador,
                objetivo: hud.killsParaGanar,
                vidas: hud.vidasJugador,
                nivel: hud.nivelJugador
            }),
            t('hud.duelo.ia', {
                kills: hud.killsEnemigo,
                objetivo: hud.killsParaGanar,
                vidas: hud.vidasEnemigo,
                nivel: hud.nivelEnemigo
            })
        );

        if (bonificaciones) {
            lineas.push(bonificaciones);
        }
        if (hud.respawnJugador > 0) {
            lineas.push(t('hud.duelo.reaparecer', { segundos: hud.respawnJugador }));
        }
    } else {
        lineas.push(
            t('hud.supervivencia.linea1', { mapa }),
            conRecarga(
                t('hud.supervivencia.linea2', {
                    municionActual: resumen.municionActual,
                    municionMaxima: resumen.municionMaxima,
                    oleada: hud.oleada,
                    totalOleadas: hud.totalOleadas
                }),
                resumen,
                t
            ),
            t('hud.supervivencia.linea3', {
                enemigos: hud.enemigosRestantes,
                puntos: resumen.puntuacion
            })
        );

        if (resumen.hayJugador2 && !resumen.red) {
            lineas.push(t('hud.jugador2', {
                vidaActual: fijo(resumen.vida2Actual),
                vidaMaxima: fijo(resumen.vida2Maxima)
            }));
        }

        if (bonificaciones) {
            lineas.push(bonificaciones);
        }
    }

    if (resumen.red) {
        const rol = t(resumen.red === 'host' ? 'hud.roles.host' : 'hud.roles.invitado');
        const ping = resumen.latencia > 0
            ? t('hud.ping', { ms: Math.round(numero(resumen.latencia)) })
            : '';
        lineas.push(t('hud.online', { rol, ping }));
    }

    return { textoVida, textoHud: lineas.join('\n') };
}

function construirCompacto(resumen, t) {
    const hud = resumen.modoHud ?? {};
    const textoVida = conRecarga(
        t('hud.compacto.vidaMunicion', {
            vidaActual: fijo(resumen.vidaActual),
            vidaMaxima: fijo(resumen.vidaMaxima),
            municionActual: entero(resumen.municionActual),
            municionMaxima: entero(resumen.municionMaxima)
        }),
        resumen,
        t
    );

    if (resumen.modo === 'tutorial') {
        return {
            textoVida,
            textoHud: t('hud.tutorial.compacto', {
                paso: entero(hud.paso),
                total: entero(hud.totalPasos)
            })
        };
    }

    if (resumen.modo === 'duelo') {
        return {
            textoVida,
            textoHud: t('hud.compacto.duelo', {
                jugador: entero(hud.killsJugador),
                objetivo: entero(hud.killsParaGanar),
                vidasJugador: entero(hud.vidasJugador),
                enemigo: entero(hud.killsEnemigo),
                vidasEnemigo: entero(hud.vidasEnemigo)
            })
        };
    }

    return {
        textoVida,
        textoHud: t('hud.compacto.supervivencia', {
            oleada: Math.max(1, Math.trunc(numero(hud.oleada, 1))),
            enemigos: entero(hud.enemigosRestantes),
            puntos: entero(resumen.puntuacion)
        })
    };
}

export function construirTextosHud({
    resumen = {},
    t = (clave) => clave,
    compacto = false,
    mapa = ''
} = {}) {
    const traducir = typeof t === 'function' ? t : (clave) => clave;
    const datos = resumen && typeof resumen === 'object' ? resumen : {};

    if (compacto) {
        return construirCompacto(datos, traducir);
    }

    return construirEscritorio(datos, traducir, mapa);
}
