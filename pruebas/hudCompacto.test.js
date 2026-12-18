import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
    construirTextosHud,
    esHudCompacto
} from '../src/presentacion/vistas/hudPartida.js';
import { esDisposicionCompacta } from '../src/presentacion/vistas/disposicionHud.js';
import { traducir } from '../src/i18n/idioma.js';

function tDe(idioma) {
    return (clave, params = null) => traducir(clave, idioma, params);
}

function resumenSupervivencia(extra = {}) {
    return {
        modo: 'supervivencia',
        vidaActual: 85.4,
        vidaMaxima: 100,
        municionActual: 12,
        municionMaxima: 40,
        puntuacion: 230,
        modoHud: {
            oleada: 2,
            totalOleadas: 5,
            enemigosRestantes: 4
        },
        ...extra
    };
}

function resumenDuelo(extra = {}) {
    return {
        modo: 'duelo',
        vidaActual: 70,
        vidaMaxima: 100,
        municionActual: 3,
        municionMaxima: 10,
        puntuacion: 15,
        modoHud: {
            killsJugador: 2,
            killsEnemigo: 1,
            killsParaGanar: 5,
            vidasJugador: 3,
            vidasEnemigo: 2,
            nivelJugador: 1,
            nivelEnemigo: 2,
            respawnJugador: 2
        },
        ...extra
    };
}

test('el HUD compacto muestra vida y munición en la primera línea y datos clave en la segunda', () => {
    const resumen = resumenSupervivencia();

    const es = construirTextosHud({
        resumen,
        t: tDe('es'),
        compacto: true,
        mapa: 'Claro del bosque'
    });
    assert.equal(es.textoVida, '85/100 · Munición 12/40');
    assert.equal(es.textoHud, 'O2 · Enemigos 4 · 230 pts');
    assert.equal(es.textoHud.includes('\n'), false);
    assert.equal(es.textoHud.includes('Claro del bosque'), false);

    const en = construirTextosHud({
        resumen,
        t: tDe('en'),
        compacto: true,
        mapa: 'Forest Clearing'
    });
    assert.equal(en.textoVida, '85/100 · Ammo 12/40');
    assert.equal(en.textoHud, 'W2 · Enemies 4 · 230 pts');
    assert.equal(en.textoHud.includes('Forest Clearing'), false);
});

test('el HUD compacto de duelo resume ambos tanques', () => {
    const resumen = resumenDuelo();
    const es = construirTextosHud({
        resumen,
        t: tDe('es'),
        compacto: true
    });
    assert.equal(es.textoVida, '70/100 · Munición 3/10');
    assert.equal(es.textoHud, 'Vos 2/5 ♥3 · IA 1/5 ♥2');

    const en = construirTextosHud({
        resumen,
        t: tDe('en'),
        compacto: true
    });
    assert.equal(en.textoVida, '70/100 · Ammo 3/10');
    assert.equal(en.textoHud, 'You 2/5 ♥3 · AI 1/5 ♥2');
});

test('el HUD compacto sanea oleadas, números y resúmenes incompletos', () => {
    const es = construirTextosHud({
        resumen: {
            modo: 'supervivencia',
            vidaActual: Number.NaN,
            vidaMaxima: 100.6,
            municionActual: 4.9,
            municionMaxima: 20.2,
            puntuacion: 77.8,
            modoHud: { oleada: 0, enemigosRestantes: 3.7 }
        },
        t: tDe('es'),
        compacto: true
    });

    assert.equal(es.textoVida, '0/101 · Munición 4/20');
    assert.equal(es.textoHud, 'O1 · Enemigos 3 · 77 pts');

    assert.doesNotThrow(() => construirTextosHud());
    assert.doesNotThrow(() => construirTextosHud({ resumen: null, compacto: true }));
    assert.doesNotThrow(() => construirTextosHud({ resumen: {}, compacto: false }));
});

test('el HUD de escritorio conserva el formato multilínea original', () => {
    const resumen = resumenSupervivencia({
        hayJugador2: true,
        vida2Actual: 59.6,
        vida2Maxima: 100,
        red: 'host',
        latencia: 42.4,
        modoHud: {
            oleada: 2,
            totalOleadas: 5,
            enemigosRestantes: 4,
            segundosVelocidad: 3,
            segundosTriple: 0,
            segundosEscudo: 2
        }
    });

    const { textoVida, textoHud } = construirTextosHud({
        resumen,
        t: tDe('es'),
        compacto: false,
        mapa: 'Claro del bosque'
    });

    assert.equal(textoVida, '85/100');
    assert.deepEqual(textoHud.split('\n'), [
        'Fase 7 · Claro del bosque',
        'Munición 12/40 · Oleada 2/5',
        'Enemigos 4 · Puntos 230',
        '⚡ 3s · ⛨ 2s',
        'Online · Anfitrión · Ping 42 ms'
    ]);

    const coop = construirTextosHud({
        resumen: resumenSupervivencia({
            hayJugador2: true,
            vida2Actual: 59.6,
            vida2Maxima: 100
        }),
        t: tDe('es'),
        compacto: false,
        mapa: 'Claro del bosque'
    });
    assert.ok(coop.textoHud.includes('P2: 60/100 · WASD + Enter'));

    const en = construirTextosHud({
        resumen: resumenSupervivencia(),
        t: tDe('en'),
        compacto: false,
        mapa: 'Forest Clearing'
    });
    assert.equal(en.textoVida, '85/100');
    assert.equal(en.textoHud.split('\n')[0], 'Phase 7 · Forest Clearing');
    assert.equal(en.textoHud.split('\n')[1], 'Ammo 12/40 · Wave 2/5');
    assert.equal(en.textoHud.split('\n')[2], 'Enemies 4 · Score 230');
});

test('el HUD de escritorio de duelo mantiene munición, marcador, bonificaciones y reaparición', () => {
    const resumen = resumenDuelo();
    resumen.modoHud.segundosVelocidad = 4;

    const { textoVida, textoHud } = construirTextosHud({
        resumen,
        t: tDe('es'),
        compacto: false,
        mapa: 'Dunas abiertas'
    });

    assert.equal(textoVida, '70/100');
    assert.deepEqual(textoHud.split('\n'), [
        'Fase 7 · Dunas abiertas · Duelo',
        'Munición 3/10',
        'Vos: 2/5 kills · 3 vidas · Nv 1',
        'IA: 1/5 kills · 2 vidas · Nv 2',
        '⚡ 4s',
        'Reaparecés en 2s'
    ]);
});

test('el HUD añade RECARGANDO... a la línea de munición cuando el arma recarga', () => {
    const escritorio = construirTextosHud({
        resumen: resumenSupervivencia({ recargando: true }),
        t: tDe('es'),
        compacto: false,
        mapa: 'Claro del bosque'
    });
    assert.equal(
        escritorio.textoHud.split('\n')[1],
        'Munición 12/40 · Oleada 2/5 · RECARGANDO...'
    );
    assert.equal(escritorio.textoHud.split('\n').length, 3, 'no agrega líneas');

    const en = construirTextosHud({
        resumen: resumenSupervivencia({ recargando: true }),
        t: tDe('en'),
        compacto: false,
        mapa: 'Forest Clearing'
    });
    assert.equal(en.textoHud.split('\n')[1], 'Ammo 12/40 · Wave 2/5 · RELOADING...');

    const compacto = construirTextosHud({
        resumen: resumenSupervivencia({ recargando: true }),
        t: tDe('es'),
        compacto: true
    });
    assert.equal(compacto.textoVida, '85/100 · Munición 12/40 · RECARGANDO...');

    const duelo = construirTextosHud({
        resumen: resumenDuelo({ recargando: true }),
        t: tDe('es'),
        compacto: false,
        mapa: 'Dunas abiertas'
    });
    assert.equal(duelo.textoHud.split('\n')[1], 'Munición 3/10 · RECARGANDO...');

    const quieto = construirTextosHud({
        resumen: resumenSupervivencia({ recargando: false }),
        t: tDe('es'),
        compacto: false,
        mapa: 'Claro del bosque'
    });
    assert.equal(quieto.textoHud.split('\n')[1], 'Munición 12/40 · Oleada 2/5');
});

test('esHudCompacto es el mismo predicado que usa la disposición del HUD', () => {
    assert.equal(esHudCompacto, esDisposicionCompacta);
    assert.equal(esHudCompacto(390, 844), true);
    assert.equal(esHudCompacto(1280, 720), false);
    assert.equal(esHudCompacto(844, 390), true);
});
