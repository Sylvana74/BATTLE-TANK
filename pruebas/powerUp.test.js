import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PowerUp } from '../src/dominio/entidades/powerUp.js';

test('el power-up de escudo activa el escudo del tanque', () => {
    const tanque = {
        escudo: 0,
        activarEscudo(segundos) {
            this.escudo = segundos;
        }
    };

    const powerUp = new PowerUp({ tipo: 'escudo' });

    assert.equal(powerUp.aplicarA(tanque), true);
    assert.equal(tanque.escudo, 8);
    assert.equal(powerUp.activo, false);

    assert.equal(powerUp.aplicarA(tanque), false);
    assert.equal(tanque.escudo, 8);
});

test('el escudo no se aplica a un tanque sin soporte', () => {
    const tanque = {};
    const powerUp = new PowerUp({ tipo: 'escudo' });

    assert.equal(powerUp.aplicarA(tanque), false);
    assert.equal(powerUp.activo, true);
});

test('el escudo anula el daño del tanque real', async () => {
    const { Tanque } = await import('../src/dominio/entidades/tanque.js');
    const tanque = new Tanque({ vidaMaxima: 100 });

    new PowerUp({ tipo: 'escudo' }).aplicarA(tanque);
    assert.equal(tanque.escudoActivo, true);
    assert.equal(tanque.recibirDanio(40), false);
    assert.equal(tanque.vidaActual, 100);

    for (let paso = 0; paso < 81; paso += 1) {
        tanque.actualizar(0.1, {});
    }
    assert.equal(tanque.escudoActivo, false);
    tanque.recibirDanio(40);
    assert.equal(tanque.vidaActual, 60);
});
