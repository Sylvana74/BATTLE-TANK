import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
    NIVELES_DIFICULTAD,
    PERFILES_DIFICULTAD,
    ajustarIaEnemigo,
    cantidadEnemigosConDificultad,
    normalizarDificultad,
    perfilDificultad
} from '../src/dominio/servicios/dificultad.js';
import { guardarDificultad, leerDificultadGuardada } from '../src/infraestructura/adaptadores/preferenciaDificultad.js';
import { recompensarBaja, BALAS_POR_BAJA } from '../src/dominio/servicios/recompensas.js';
import { ReglasDuelo } from '../src/dominio/modos/reglasDuelo.js';
import { dibujarQr } from '../src/presentacion/vistas/codigoQr.js';

test('hay cuatro dificultades y cada una es más dura que la anterior', () => {
    assert.deepEqual(NIVELES_DIFICULTAD, ['facil', 'normal', 'dificil', 'diablo']);

    for (let i = 1; i < NIVELES_DIFICULTAD.length; i++) {
        const antes = PERFILES_DIFICULTAD[NIVELES_DIFICULTAD[i - 1]];
        const ahora = PERFILES_DIFICULTAD[NIVELES_DIFICULTAD[i]];
        assert.ok(ahora.vidaJugador < antes.vidaJugador);
        assert.ok(ahora.municionJugador < antes.municionJugador);
        assert.ok(ahora.balasPorBaja < antes.balasPorBaja);
        assert.ok(ahora.cantidadEnemigos > antes.cantidadEnemigos);
        assert.ok(ahora.danioEnemigo > antes.danioEnemigo);
        assert.ok(ahora.vidaEnemigo > antes.vidaEnemigo);
        assert.ok(ahora.intervaloPowerUp > antes.intervaloPowerUp);
    }
});

test('un valor raro cae en normal', () => {
    assert.equal(normalizarDificultad('imposible'), 'normal');
    assert.equal(perfilDificultad(undefined), PERFILES_DIFICULTAD.normal);
});

test('la cantidad de enemigos se ajusta pero nunca baja de uno', () => {
    assert.equal(cantidadEnemigosConDificultad(5, 'facil'), 3);
    assert.equal(cantidadEnemigosConDificultad(10, 'diablo'), 14);
    assert.equal(cantidadEnemigosConDificultad(1, 'facil'), 1);
});

test('la IA ve y dispara desde más lejos en diablo', () => {
    const ia = { radioDeteccion: 400, radioPerdida: 600, alcanceDisparo: 500, toleranciaDisparo: 8 };
    const diablo = ajustarIaEnemigo(ia, 'diablo');
    const facil = ajustarIaEnemigo(ia, 'facil');
    assert.ok(diablo.alcanceDisparo > ia.alcanceDisparo);
    assert.ok(facil.alcanceDisparo < ia.alcanceDisparo);
    assert.equal(diablo.toleranciaDisparo, 8);
});

test('la dificultad elegida se guarda en el navegador', () => {
    const datos = new Map();
    const almacen = { getItem: (clave) => datos.get(clave) ?? null, setItem: (clave, valor) => datos.set(clave, valor) };

    assert.equal(leerDificultadGuardada(almacen), 'normal');
    assert.equal(guardarDificultad('diablo', almacen), 'diablo');
    assert.equal(leerDificultadGuardada(almacen), 'diablo');
    assert.equal(guardarDificultad('cualquiera', almacen), 'normal');
    assert.equal(leerDificultadGuardada({ getItem: () => { throw new Error('bloqueado'); } }), 'normal');
});

test('la recompensa por baja usa las balas de la dificultad', () => {
    let recargadas = 0;
    const tanque = { id: 'jugador', arma: { recargar: (balas) => { recargadas = balas; return balas; } } };

    recompensarBaja('jugador', [tanque], 7);
    assert.equal(recargadas, 7);
    recompensarBaja('jugador', [tanque]);
    assert.equal(recargadas, BALAS_POR_BAJA);
});

test('el duelo acepta vidas distintas para el jugador y la IA', () => {
    const duelo = new ReglasDuelo({ vidasIniciales: 5, vidasEnemigo: 2 });
    const hud = duelo.obtenerEstadoHud({});
    assert.equal(hud.vidasJugador, 5);
    assert.equal(hud.vidasEnemigo, 2);
});

test('el QR se dibuja con el generador y falla sin romper si no hay generador', () => {
    const pintados = [];
    const lienzo = {
        width: 0,
        height: 0,
        getContext: () => ({
            fillStyle: '',
            fillRect: (...rect) => pintados.push(rect)
        })
    };
    const generador = () => ({
        addData() {},
        make() {},
        getModuleCount: () => 21,
        isDark: (fila, columna) => (fila + columna) % 2 === 0
    });

    assert.equal(dibujarQr(lienzo, 'https://ejemplo/?unirse=ABCDE', generador), true);
    assert.ok(lienzo.width > 0);
    assert.ok(pintados.length > 200);
    assert.equal(dibujarQr(lienzo, 'x', undefined), false);
});
