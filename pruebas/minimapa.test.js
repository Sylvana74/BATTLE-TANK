import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
    TAMANO_MINIMAPA_COMPACTO,
    TAMANO_MINIMAPA_ESCRITORIO,
    esDisposicionCompacta,
    tamanoMinimapa
} from '../src/presentacion/vistas/disposicionHud.js';
import {
    COLORES_MINIMAPA,
    MARGEN_MINIMAPA,
    colorPowerUp,
    crearModeloMinimapa,
    dibujarMinimapa,
    proyectarPuntoMinimapa
} from '../src/presentacion/vistas/minimapa.js';

function crearContextoFalso() {
    const operaciones = [];
    return {
        operaciones,
        ctx: {
            fillStyle: '',
            strokeStyle: '',
            lineWidth: 1,
            clearRect(...args) {
                operaciones.push({ tipo: 'clearRect', args });
            },
            fillRect(...args) {
                operaciones.push({ tipo: 'fillRect', args, color: this.fillStyle });
            },
            strokeRect(...args) {
                operaciones.push({ tipo: 'strokeRect', args, color: this.strokeStyle });
            },
            beginPath() {
                operaciones.push({ tipo: 'beginPath' });
            },
            arc(...args) {
                operaciones.push({ tipo: 'arc', args });
            },
            fill() {
                operaciones.push({ tipo: 'fill', color: this.fillStyle });
            },
            stroke() {
                operaciones.push({ tipo: 'stroke', color: this.strokeStyle });
            }
        }
    };
}

test('la disposición compacta cubre móvil vertical y apaisado de poca altura', () => {
    assert.equal(TAMANO_MINIMAPA_ESCRITORIO, 108);
    assert.equal(TAMANO_MINIMAPA_COMPACTO, 74);
    assert.equal(esDisposicionCompacta(1280, 720), false);
    assert.equal(esDisposicionCompacta(901, 700), false);
    assert.equal(esDisposicionCompacta(900, 700), true);
    assert.equal(esDisposicionCompacta(390, 844), true);
    assert.equal(esDisposicionCompacta(844, 390), true);
    assert.equal(esDisposicionCompacta(1200, 520), true);
    assert.equal(esDisposicionCompacta(1200, 521), false);
    assert.equal(esDisposicionCompacta(600, 521), true);
    assert.equal(esDisposicionCompacta(0, 500), false);
    assert.equal(esDisposicionCompacta(Number.NaN, 500), false);
    assert.equal(tamanoMinimapa(1280, 720), 108);
    assert.equal(tamanoMinimapa(390, 844), 74);
    assert.equal(tamanoMinimapa(844, 390), 74);
    assert.equal(tamanoMinimapa(1200, 500), 74);
    assert.equal(tamanoMinimapa(901, 700), 108);
});

test('proyectarPuntoMinimapa respeta el contorno y limita puntos externos', () => {
    const modelo = crearModeloMinimapa({
        mundo: { ancho: 1000, alto: 500 },
        jugadores: [{ x: 1000, y: 500, esLocal: true }]
    }, 100);

    const margen = Math.min(MARGEN_MINIMAPA, 100 * 0.08);
    assert.ok(margen > 0);
    assert.equal(modelo.mundo.ancho, 100 - margen * 2);
    assert.ok(modelo.mundo.x >= margen);
    assert.ok(modelo.mundo.y >= margen);
    assert.ok(Math.abs(modelo.mundo.ancho / modelo.mundo.alto - 2) < 1e-9);

    const centro = proyectarPuntoMinimapa({ x: 0, y: 0 }, modelo);
    const borde = proyectarPuntoMinimapa({ x: 1000, y: 500 }, modelo);
    assert.equal(centro.x, modelo.mundo.x);
    assert.equal(centro.y, modelo.mundo.y);
    assert.ok(Math.abs(borde.x - (modelo.mundo.x + modelo.mundo.ancho)) < 1e-9);
    assert.ok(Math.abs(borde.y - (modelo.mundo.y + modelo.mundo.alto)) < 1e-9);

    const fuera = proyectarPuntoMinimapa({ x: -999, y: 99999 }, modelo);
    assert.ok(fuera.x >= modelo.mundo.x);
    assert.ok(fuera.y <= modelo.mundo.y + modelo.mundo.alto + 1e-9);
});

test('crearModeloMinimapa filtra entidades no activas y colorea por rol y tipo', () => {
    const datos = {
        mundo: { ancho: 1920, alto: 1280 },
        muros: [
            { x: 100, y: 100, radio: 30 },
            { x: 200, y: 200, activo: false },
            { x: 300, y: 300, visible: false },
            { x: 400, y: 400, destruido: true },
            { x: Number.NaN, y: 500 },
            { x: 600, y: 600, radio: 60 }
        ],
        powerUps: [
            { x: 10, y: 10, tipo: 'vida' },
            { x: 20, y: 20, tipo: 'velocidad' },
            { x: 30, y: 30, tipo: 'triple' },
            { x: 40, y: 40, tipo: 'escudo' },
            { x: 50, y: 50, tipo: 'vida', activo: false }
        ],
        enemigos: [
            { x: 100, y: 100 },
            { x: 110, y: 110, destruido: true },
            { x: 120, y: 120, activo: false },
            { x: Infinity, y: 100 }
        ],
        jugadores: [
            { x: 150, y: 150, esLocal: true },
            { x: 160, y: 160, esLocal: false },
            { x: 170, y: 170, esLocal: false, destruido: true }
        ]
    };

    const modelo = crearModeloMinimapa(datos, 108);

    assert.equal(modelo.ancho, 108);
    assert.equal(modelo.alto, 108);
    assert.equal(modelo.muros.length, 2);
    assert.equal(modelo.powerUps.length, 4);
    assert.deepEqual(modelo.powerUps.map((item) => item.color), [
        COLORES_MINIMAPA.powerUpVerde,
        COLORES_MINIMAPA.powerUpVerde,
        COLORES_MINIMAPA.powerUpDorado,
        COLORES_MINIMAPA.powerUpDorado
    ]);
    assert.equal(modelo.enemigos.length, 1);
    assert.equal(modelo.enemigos[0].color, COLORES_MINIMAPA.enemigo);
    assert.equal(modelo.jugadores.length, 2);
    assert.equal(modelo.jugadores[0].esLocal, true);
    assert.equal(modelo.jugadores[0].color, COLORES_MINIMAPA.jugador);
    assert.equal(modelo.jugadores[1].esLocal, false);
    assert.equal(modelo.jugadores[1].color, COLORES_MINIMAPA.aliado);

    for (const punto of [
        ...modelo.muros,
        ...modelo.powerUps,
        ...modelo.enemigos,
        ...modelo.jugadores
    ]) {
        assert.ok(punto.x >= modelo.mundo.x);
        assert.ok(punto.y >= modelo.mundo.y);
        assert.ok(punto.x <= modelo.mundo.x + modelo.mundo.ancho + 1e-9);
        assert.ok(punto.y <= modelo.mundo.y + modelo.mundo.alto + 1e-9);
        assert.ok(punto.radio > 0);
    }
});

test('crearModeloMinimapa tolera datos inválidos y usa valores por defecto', () => {
    const vacio = crearModeloMinimapa(null, 108);
    assert.equal(vacio.ancho, 108);
    assert.deepEqual(vacio.muros, []);
    assert.deepEqual(vacio.powerUps, []);
    assert.deepEqual(vacio.enemigos, []);
    assert.deepEqual(vacio.jugadores, []);
    assert.ok(vacio.mundo.ancho > 0);
    assert.ok(vacio.mundo.alto > 0);

    const defecto = crearModeloMinimapa({}, Number.NaN);
    assert.equal(defecto.ancho, TAMANO_MINIMAPA_ESCRITORIO);
    assert.equal(colorPowerUp('triple'), COLORES_MINIMAPA.powerUpDorado);
    assert.equal(colorPowerUp('escudo'), COLORES_MINIMAPA.powerUpDorado);
    assert.equal(colorPowerUp('vida'), COLORES_MINIMAPA.powerUpVerde);
    assert.equal(colorPowerUp('velocidad'), COLORES_MINIMAPA.powerUpVerde);
    assert.equal(colorPowerUp(undefined), COLORES_MINIMAPA.powerUpVerde);
});

test('dibujarMinimapa pinta contorno, entidades y borde del jugador local', () => {
    const datos = {
        mundo: { ancho: 1920, alto: 1280 },
        muros: [
            { x: 200, y: 200, radio: 30 },
            { x: 600, y: 400, radio: 40 }
        ],
        powerUps: [
            { x: 300, y: 300, tipo: 'vida' },
            { x: 400, y: 400, tipo: 'triple' },
            { x: 500, y: 500, tipo: 'escudo' }
        ],
        enemigos: [{ x: 700, y: 700 }],
        jugadores: [
            { x: 800, y: 800, esLocal: true },
            { x: 900, y: 900, esLocal: false }
        ]
    };
    const modelo = crearModeloMinimapa(datos, 100);
    const { ctx, operaciones } = crearContextoFalso();

    dibujarMinimapa(ctx, modelo);

    const clear = operaciones.filter((op) => op.tipo === 'clearRect');
    assert.equal(clear.length, 1);
    assert.deepEqual(clear[0].args, [0, 0, 100, 100]);

    const contorno = operaciones.filter((op) => op.tipo === 'strokeRect');
    assert.equal(contorno.length, 1);
    assert.equal(contorno[0].color, COLORES_MINIMAPA.contorno);

    const arcos = operaciones.filter((op) => op.tipo === 'arc');
    assert.equal(arcos.length, 8);

    const rellenos = operaciones.filter((op) => op.tipo === 'fill')
        .map((op) => op.color);
    assert.ok(rellenos.includes(COLORES_MINIMAPA.muro));
    assert.ok(rellenos.includes(COLORES_MINIMAPA.powerUpVerde));
    assert.ok(rellenos.includes(COLORES_MINIMAPA.powerUpDorado));
    assert.ok(rellenos.includes(COLORES_MINIMAPA.enemigo));
    assert.ok(rellenos.includes(COLORES_MINIMAPA.jugador));
    assert.ok(rellenos.includes(COLORES_MINIMAPA.aliado));

    const trazos = operaciones.filter((op) => op.tipo === 'stroke');
    assert.equal(trazos.length, 1);
    assert.equal(trazos[0].color, 'rgba(255, 255, 255, 0.85)');

    assert.doesNotThrow(() => dibujarMinimapa(null, modelo));
    assert.doesNotThrow(() => dibujarMinimapa(ctx, null));
});
