import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
    TIPOS_ARQUETIPO,
    ARQUETIPOS_ENEMIGOS,
    esArquetipoValido,
    obtenerArquetipo,
    perfilOleada,
    arquetipoParaOleada
} from '../src/dominio/servicios/arquetiposEnemigos.js';

test('el catálogo define un perfil completo por arquetipo', () => {
    for (const tipo of TIPOS_ARQUETIPO) {
        const perfil = ARQUETIPOS_ENEMIGOS[tipo];
        assert.ok(perfil, `falta el perfil ${tipo}`);

        for (const clave of [
            'vida',
            'velocidad',
            'giroCasco',
            'cadencia',
            'danio',
            'velocidadBala',
            'disparos',
            'escala',
            'anchoBarra',
            'ia'
        ]) {
            assert.ok(perfil[clave] !== undefined, `${tipo} no define ${clave}`);
        }

        assert.ok(perfil.vida > 0);
        assert.ok(perfil.velocidad > 0);
        assert.ok(perfil.disparos >= 1);
        assert.ok(perfil.ia.radioDeteccion > 0);
        assert.ok(perfil.ia.alcanceDisparo > 0);
    }
});

test('las primeras oleadas son estándar y las medias suman arquetipos', () => {
    assert.deepEqual(perfilOleada(1), ['estandar']);
    assert.deepEqual(perfilOleada(2), ['estandar']);
    assert.ok(perfilOleada(3).includes('artillero'));
    assert.ok(perfilOleada(4).includes('blindado'));
    assert.ok(perfilOleada(5).includes('francotirador'));
});

test('la oleada del jefe empieza con el jefe y sigue con escoltas', () => {
    const perfil = perfilOleada(10, { esJefe: true });

    assert.equal(perfil[0], 'jefe');
    assert.ok(perfil.length > 1);
    assert.equal(arquetipoParaOleada(10, 0, { esJefe: true }), 'jefe');
});

test('arquetipoParaOleada cicla el perfil y sanea índices', () => {
    const perfil = perfilOleada(6);

    assert.equal(arquetipoParaOleada(6, 0), perfil[0]);
    assert.equal(arquetipoParaOleada(6, perfil.length), perfil[0]);
    assert.equal(arquetipoParaOleada(6, -3), perfil[0]);
    assert.equal(arquetipoParaOleada(Number.NaN, 0), 'estandar');
});

test('obtenerArquetipo cae al estándar ante nombres inválidos', () => {
    assert.equal(obtenerArquetipo('jefe'), ARQUETIPOS_ENEMIGOS.jefe);
    assert.equal(obtenerArquetipo('no-existe'), ARQUETIPOS_ENEMIGOS.estandar);
    assert.equal(obtenerArquetipo(null), ARQUETIPOS_ENEMIGOS.estandar);
    assert.equal(esArquetipoValido('blindado'), true);
    assert.equal(esArquetipoValido(''), false);
});
