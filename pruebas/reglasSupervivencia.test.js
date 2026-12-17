import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ReglasSupervivencia } from '../src/dominio/modos/reglasSupervivencia.js';

function oleada(cantidad = 1) {
    return {
        enemigos: Array.from({ length: cantidad }, (_, indice) => ({
            x: 100 + indice * 50,
            y: 100
        }))
    };
}

function mundoQueRegistra(registro, puedeCrear = () => true) {
    return {
        crearPowerUp: (tipo) => {
            registro.push(tipo);
            return puedeCrear(tipo) ? { tipo } : null;
        }
    };
}

test('supervivencia crea power-ups cada 10 segundos', () => {
    const reglas = new ReglasSupervivencia([oleada(2)]);
    const pedidos = [];
    const contexto = mundoQueRegistra(pedidos);

    reglas.iniciar({});
    reglas.actualizar(9.9, contexto);
    assert.deepEqual(pedidos, []);

    reglas.actualizar(0.2, contexto);
    assert.deepEqual(pedidos, ['vida']);

    reglas.actualizar(10, contexto);
    assert.deepEqual(pedidos, ['vida', 'velocidad']);
});

test('supervivencia acepta un intervalo configurable', () => {
    const reglas = new ReglasSupervivencia([oleada(1)], { intervaloPowerUp: 3 });
    const pedidos = [];
    const contexto = mundoQueRegistra(pedidos);

    reglas.iniciar({});
    reglas.actualizar(3, contexto);
    assert.deepEqual(pedidos, ['vida']);
});

test('si el mundo está lleno, el ciclo no avanza', () => {
    const reglas = new ReglasSupervivencia([oleada(1)], { intervaloPowerUp: 1 });
    const pedidos = [];
    let hayLugar = false;
    const contexto = mundoQueRegistra(pedidos, () => hayLugar);

    reglas.iniciar({});
    reglas.actualizar(1, contexto);
    reglas.actualizar(1, contexto);
    assert.deepEqual(pedidos, ['vida', 'vida']);

    hayLugar = true;
    reglas.actualizar(1, contexto);
    reglas.actualizar(1, contexto);
    assert.deepEqual(pedidos, ['vida', 'vida', 'vida', 'velocidad']);
});

test('no crea power-ups fuera del estado jugando', () => {
    const reglas = new ReglasSupervivencia([
        oleada(1),
        oleada(1)
    ], { intervaloPowerUp: 1 });
    const pedidos = [];

    reglas.iniciar({});
    // Eliminar el único enemigo de la primera oleada deja la partida en
    // intermedio (todavía quedan oleadas).
    assert.deepEqual(reglas.alEliminarEnemigo({}), { tipo: 'intermedio' });

    reglas.actualizar(5, mundoQueRegistra(pedidos));
    assert.deepEqual(pedidos, []);
});

test('ajustarEnemigosOleada cuenta los enemigos realmente creados', () => {
    const reglas = new ReglasSupervivencia([oleada(1), oleada(1)]);
    reglas.iniciar({});

    // El controlador generó 3 enemigos aunque el nivel define 1.
    reglas.ajustarEnemigosOleada(3);

    assert.equal(reglas.alEliminarEnemigo({}), null);
    assert.equal(reglas.alEliminarEnemigo({}), null);
    assert.deepEqual(reglas.alEliminarEnemigo({}), { tipo: 'intermedio' });
});

test('un nivel de tres oleadas se juega como campaña de diez y termina en victoria', () => {
    const reglas = new ReglasSupervivencia([
        oleada(2),
        oleada(3),
        oleada(4)
    ]);
    reglas.iniciar({});

    assert.equal(reglas.obtenerEstadoHud().totalOleadas, 10);

    for (let numero = 1; numero <= 10; numero += 1) {
        assert.equal(reglas.obtenerEstadoHud().oleada, numero);

        reglas.ajustarEnemigosOleada(1);
        const accion = reglas.alEliminarEnemigo({});

        if (numero < 10) {
            assert.deepEqual(accion, { tipo: 'intermedio' });
            reglas.continuar({ iniciarOleada: () => {} });
        } else {
            assert.deepEqual(accion, { tipo: 'victoria' });
        }
    }
});
