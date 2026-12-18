import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ReglasTutorial, RADIO_LLEGADA, puntoLibre } from '../src/dominio/modos/reglasTutorial.js';
import { Arma } from '../src/dominio/valor/arma.js';
import { crearModeloMinimapa } from '../src/presentacion/vistas/minimapa.js';
import { construirTextosHud } from '../src/presentacion/vistas/hudPartida.js';

function crearContexto() {
    const oleadas = [];
    const jugador = { x: 1000, y: 1000, arma: new Arma({ municionMaxima: 10 }) };
    return {
        oleadas,
        contexto: {
            jugador,
            muros: [],
            spawnJugador: { x: 1000, y: 1000 },
            iniciarOleada: (lista) => oleadas.push(lista)
        }
    };
}

function irA(contexto, reglas) {
    const objetivo = reglas.objetivoActual();
    contexto.jugador.x = objetivo.x;
    contexto.jugador.y = objetivo.y;
    reglas.actualizar(0.016, contexto);
}

test('el tutorial pasa por A, B y C, después blancos, recarga y termina', () => {
    const { contexto, oleadas } = crearContexto();
    const reglas = new ReglasTutorial({ mundo: { ancho: 2400, alto: 2400 } });
    assert.deepEqual(reglas.iniciar(contexto), []);

    assert.equal(reglas.etapa, 'mover');
    assert.equal(reglas.objetivoActual().letra, 'A');
    irA(contexto, reglas);
    assert.equal(reglas.etapa, 'retroceder');
    assert.equal(reglas.objetivoActual().letra, 'B');
    irA(contexto, reglas);
    assert.equal(reglas.objetivoActual().letra, 'C');
    irA(contexto, reglas);

    assert.equal(reglas.etapa, 'disparar');
    assert.equal(reglas.objetivoActual(), null);
    assert.equal(oleadas.length, 1);
    assert.equal(oleadas[0].length, 2);
    assert.equal(reglas.enemigosQuietos, true);

    reglas.alEliminarEnemigo(contexto);
    assert.equal(reglas.etapa, 'disparar');
    reglas.alEliminarEnemigo(contexto);
    assert.equal(reglas.etapa, 'recargar');

    reglas.actualizar(0.016, contexto);
    assert.ok(contexto.jugador.arma.municionActual < contexto.jugador.arma.municionMaxima);
    assert.equal(contexto.jugador.arma.iniciarRecargaManual(), true);
    reglas.actualizar(0.016, contexto);
    assert.equal(reglas.etapa, 'listo');

    for (let i = 0; i < 200 && !reglas.terminado; i++) {
        reglas.actualizar(0.05, contexto);
    }
    assert.equal(reglas.terminado, true);
});

test('lejos de la letra no avanza', () => {
    const { contexto } = crearContexto();
    const reglas = new ReglasTutorial();
    reglas.iniciar(contexto);
    const objetivo = reglas.objetivoActual();
    contexto.jugador.x = objetivo.x + RADIO_LLEGADA * 2;
    contexto.jugador.y = objetivo.y;
    reglas.actualizar(0.016, contexto);
    assert.equal(reglas.etapa, 'mover');
});

test('las letras evitan los muros y los bordes', () => {
    const muro = { x: 1000, y: 700, radio: 40 };
    const punto = puntoLibre({ x: 1000, y: 1000 }, [{ x: 0, y: -1 }, { x: 1, y: 0 }], { muros: [muro] });
    assert.ok(Math.hypot(punto.x - muro.x, punto.y - muro.y) > muro.radio + 40);

    const borde = puntoLibre({ x: 50, y: 50 }, [{ x: 0, y: -1 }], { ancho: 2400, alto: 2400 });
    assert.ok(borde.x >= 80 && borde.y >= 80);
});

test('la letra aparece en el radar y el HUD muestra el paso', () => {
    const modelo = crearModeloMinimapa({ objetivo: { x: 1200, y: 1200, letra: 'B' } }, 120);
    assert.equal(modelo.objetivo.letra, 'B');

    const sinObjetivo = crearModeloMinimapa({}, 120);
    assert.equal(sinObjetivo.objetivo, null);

    const textos = construirTextosHud({
        resumen: { modo: 'tutorial', modoHud: { paso: 2, totalPasos: 5 } },
        t: (clave, params) => `${clave}:${params?.paso ?? ''}`,
        compacto: true
    });
    assert.equal(textos.textoHud, 'hud.tutorial.compacto:2');
});
