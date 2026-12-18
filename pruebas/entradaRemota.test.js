import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
    EntradaRemota,
    VIGENCIA_ENTRADA_REMOTA_MS
} from '../src/infraestructura/red/entradaRemota.js';
import { entradaVacia } from '../src/infraestructura/red/protocoloRed.js';

test('la entrada remota arranca vacía y vencida', () => {
    const entrada = new EntradaRemota();
    assert.deepEqual(entrada.obtenerEstado(), entradaVacia());
    assert.equal(entrada.estaVigente(1000), false);
});

test('la entrada remota queda vigente desde que se recibe', () => {
    const entrada = new EntradaRemota();
    entrada.actualizar({ adelante: true, direccion: 400, intensidad: 2 }, 1000);

    assert.equal(entrada.estaVigente(1000), true);
    assert.equal(entrada.estaVigente(1000 + VIGENCIA_ENTRADA_REMOTA_MS), true);
    assert.equal(entrada.estaVigente(1000 + VIGENCIA_ENTRADA_REMOTA_MS + 1), false);

    const estado = entrada.obtenerEstado();
    assert.equal(estado.adelante, true);
    assert.equal(estado.direccion, 40);
    assert.equal(estado.intensidad, 1);
});

test('la entrada remota respeta un máximo de vigencia personalizado', () => {
    const entrada = new EntradaRemota();
    entrada.actualizar({ atras: true }, 500);
    assert.equal(entrada.estaVigente(550, 50), true);
    assert.equal(entrada.estaVigente(551, 50), false);
    assert.equal(entrada.estaVigente(500, -1), false);
});

test('actualizar la entrada remota con null la invalida', () => {
    const entrada = new EntradaRemota();
    entrada.actualizar({ atras: true }, 1000);
    entrada.actualizar(null, 1000);

    assert.equal(entrada.estaVigente(1000), false);
    assert.deepEqual(entrada.obtenerEstado(), entradaVacia());
});
