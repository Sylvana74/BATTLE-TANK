import { test } from 'node:test';
import assert from 'node:assert/strict';
import { enemigoMasCercanoEnRango } from '../src/dominio/servicios/autoapuntado.js';

test('enemigoMasCercanoEnRango elige el enemigo vivo más cercano', () => {
    const origen = { x: 0, y: 0 };
    const lejano = { x: 100, y: 0 };
    const cercano = { x: 30, y: 0 };
    const destruido = { x: 5, y: 0, estaDestruido: true };

    assert.equal(
        enemigoMasCercanoEnRango(origen, [lejano, destruido, cercano]),
        cercano
    );
});

test('enemigoMasCercanoEnRango respeta el rango máximo', () => {
    const origen = { x: 0, y: 0 };
    const lejano = { x: 500, y: 0 };
    const medio = { x: 120, y: 0 };

    assert.equal(enemigoMasCercanoEnRango(origen, [lejano], 100), null);
    assert.equal(enemigoMasCercanoEnRango(origen, [lejano, medio], 100), null);
    assert.equal(enemigoMasCercanoEnRango(origen, [lejano], 500), lejano);
    assert.equal(enemigoMasCercanoEnRango(origen, [lejano, medio], 150), medio);
});

test('enemigoMasCercanoEnRango tolera entradas inválidas', () => {
    assert.equal(enemigoMasCercanoEnRango(null, []), null);
    assert.equal(enemigoMasCercanoEnRango({ x: 0, y: 0 }, null), null);
    assert.equal(enemigoMasCercanoEnRango({ x: Number.NaN, y: 0 }, [{ x: 1, y: 1 }]), null);
    assert.equal(
        enemigoMasCercanoEnRango(
            { x: 0, y: 0 },
            [null, { x: Number.NaN, y: 2 }],
            100
        ),
        null
    );
    const valido = { x: 10, y: 0 };
    assert.equal(
        enemigoMasCercanoEnRango({ x: 0, y: 0 }, [null, { x: Infinity, y: 0 }, valido], 100),
        valido
    );
    assert.equal(
        enemigoMasCercanoEnRango({ x: 0, y: 0 }, [null, { x: Number.NaN, y: 2 }, valido], 100),
        valido
    );
});
