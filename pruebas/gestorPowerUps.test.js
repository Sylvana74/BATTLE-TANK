import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
    CICLO_POWER_UPS,
    GestorPowerUps
} from '../src/dominio/servicios/gestorPowerUps.js';

function mundoQueRegistra(registro, puedeCrear = () => true) {
    return {
        crearPowerUp: (tipo) => {
            registro.push(tipo);
            return puedeCrear(tipo) ? { tipo } : null;
        }
    };
}

test('el ciclo de power-ups es vida, velocidad, triple y escudo', () => {
    assert.deepEqual([...CICLO_POWER_UPS], ['vida', 'velocidad', 'triple', 'escudo']);
});

test('no pide power-ups antes del intervalo', () => {
    const gestor = new GestorPowerUps({ intervalo: 10 });
    const pedidos = [];
    const contexto = mundoQueRegistra(pedidos);

    assert.equal(gestor.actualizar(9.9, contexto), null);
    assert.deepEqual(pedidos, []);

    const creado = gestor.actualizar(0.2, contexto);
    assert.deepEqual(creado, { tipo: 'vida' });
    assert.deepEqual(pedidos, ['vida']);
});

test('usa 10 segundos por defecto', () => {
    const gestor = new GestorPowerUps();
    const pedidos = [];
    const contexto = mundoQueRegistra(pedidos);

    gestor.actualizar(9.9, contexto);
    assert.deepEqual(pedidos, []);
    gestor.actualizar(0.1, contexto);
    assert.deepEqual(pedidos, ['vida']);
});

test('rota el ciclo cada vez que el mundo crea el power-up', () => {
    const gestor = new GestorPowerUps({ intervalo: 1 });
    const pedidos = [];
    const contexto = mundoQueRegistra(pedidos);

    for (let paso = 0; paso < 6; paso += 1) {
        gestor.actualizar(1, contexto);
    }

    assert.deepEqual(pedidos, [
        'vida', 'velocidad', 'triple', 'escudo', 'vida', 'velocidad'
    ]);
});

test('si el mundo no puede crearlo, reintenta el mismo tipo', () => {
    const gestor = new GestorPowerUps({ intervalo: 1 });
    const pedidos = [];
    let hayLugar = false;
    const contexto = mundoQueRegistra(pedidos, () => hayLugar);

    gestor.actualizar(1, contexto); // falla
    gestor.actualizar(1, contexto); // falla
    hayLugar = true;
    gestor.actualizar(1, contexto); // crea vida
    gestor.actualizar(1, contexto); // crea velocidad

    assert.deepEqual(pedidos, ['vida', 'vida', 'vida', 'velocidad']);
});

test('respeta el tope del mundo sin trabarse', () => {
    const gestor = new GestorPowerUps({ intervalo: 1 });
    const pedidos = [];
    let activos = 3; // el mundo ya está en el tope
    const contexto = mundoQueRegistra(pedidos, () => {
        if (activos >= 3) {
            return false;
        }
        activos += 1;
        return true;
    });

    gestor.actualizar(1, contexto);
    gestor.actualizar(1, contexto);
    assert.deepEqual(pedidos, ['vida', 'vida']);

    activos = 0; // el jugador recogió los que había
    gestor.actualizar(1, contexto);
    gestor.actualizar(1, contexto);
    assert.deepEqual(pedidos, ['vida', 'vida', 'vida', 'velocidad']);
});

test('ignora dt inválido o no positivo', () => {
    const gestor = new GestorPowerUps({ intervalo: 1 });
    const pedidos = [];
    const contexto = mundoQueRegistra(pedidos);

    gestor.actualizar(0, contexto);
    gestor.actualizar(-5, contexto);
    gestor.actualizar(Number.NaN, contexto);

    assert.deepEqual(pedidos, []);
    assert.equal(gestor.restante, 1);
});

test('un dt enorme no acumula apariciones', () => {
    const gestor = new GestorPowerUps({ intervalo: 10 });
    const pedidos = [];
    const contexto = mundoQueRegistra(pedidos);

    gestor.actualizar(35, contexto);
    assert.deepEqual(pedidos, ['vida']);
    assert.equal(gestor.restante, 10);
});

test('acepta un ciclo personalizado y lo valida', () => {
    const gestor = new GestorPowerUps({ intervalo: 1, ciclo: ['escudo', 'vida'] });
    const pedidos = [];
    const contexto = mundoQueRegistra(pedidos);

    gestor.actualizar(1, contexto);
    gestor.actualizar(1, contexto);
    gestor.actualizar(1, contexto);

    assert.deepEqual(pedidos, ['escudo', 'vida', 'escudo']);
    assert.equal(gestor.tipoSiguiente, 'vida');
});

test('tolera un contexto sin crearPowerUp', () => {
    const gestor = new GestorPowerUps({ intervalo: 1 });

    assert.equal(gestor.actualizar(1, {}), null);
    assert.equal(gestor.actualizar(1, null), null);
    // El ciclo no avanzó porque nunca hubo creación.
    assert.equal(gestor.tipoSiguiente, 'vida');
});
