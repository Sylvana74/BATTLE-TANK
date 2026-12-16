import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
    ZONA_MUERTA_JOYSTICK,
    ZONA_GIRO_JOYSTICK,
    RELACION_GIRO_JOYSTICK,
    SUAVIZADO_JOYSTICK,
    vectorVacio,
    normalizarVector,
    suavizarVector,
    accionesDesdeVector
} from '../src/infraestructura/adaptadores/joystickTactil.js';

test('vectorVacio está en reposo', () => {
    assert.deepEqual(vectorVacio(), { x: 0, y: 0, activo: false });
});

test('normalizarVector aplica la zona muerta', () => {
    assert.deepEqual(normalizarVector(0.1, 0.1), { x: 0, y: 0, activo: false });
    assert.deepEqual(
        normalizarVector(0, 0),
        { x: 0, y: 0, activo: false }
    );
    assert.equal(ZONA_MUERTA_JOYSTICK, 0.18);
});

test('normalizarVector acepta una zona muerta personalizada', () => {
    assert.deepEqual(
        normalizarVector(0.3, 0, 0.5),
        { x: 0, y: 0, activo: false }
    );
    assert.deepEqual(
        normalizarVector(0.3, 0, 0.2),
        { x: 0.3, y: 0, activo: true }
    );
});

test('normalizarVector limita la magnitud a 1', () => {
    const vector = normalizarVector(3, 4);
    assert.ok(Math.abs(Math.hypot(vector.x, vector.y) - 1) < 1e-9);
    assert.ok(vector.x > 0.59 && vector.x < 0.61);
    assert.ok(vector.y > 0.79 && vector.y < 0.81);
});

test('normalizarVector sanea valores no finitos', () => {
    assert.deepEqual(
        normalizarVector(Number.NaN, Number.POSITIVE_INFINITY),
        { x: 0, y: 0, activo: false }
    );
});

test('accionesDesdeVector traduce los cuatro sentidos', () => {
    assert.deepEqual(accionesDesdeVector({ x: 0, y: -1 }), {
        adelante: true, atras: false, girarIzquierda: false, girarDerecha: false
    });
    assert.deepEqual(accionesDesdeVector({ x: 0, y: 1 }), {
        adelante: false, atras: true, girarIzquierda: false, girarDerecha: false
    });
    assert.deepEqual(accionesDesdeVector({ x: -1, y: 0 }), {
        adelante: false, atras: false, girarIzquierda: true, girarDerecha: false
    });
    assert.deepEqual(accionesDesdeVector({ x: 1, y: 0 }), {
        adelante: false, atras: false, girarIzquierda: false, girarDerecha: true
    });
});

test('accionesDesdeVector permite diagonales', () => {
    assert.deepEqual(accionesDesdeVector({ x: 1, y: -1 }), {
        adelante: true, atras: false, girarIzquierda: false, girarDerecha: true
    });
    assert.deepEqual(accionesDesdeVector({ x: -1, y: 1 }), {
        adelante: false, atras: true, girarIzquierda: true, girarDerecha: false
    });
});

test('accionesDesdeVector ignora el reposo y los datos inválidos', () => {
    const quieto = { adelante: false, atras: false, girarIzquierda: false, girarDerecha: false };
    assert.deepEqual(accionesDesdeVector(null), quieto);
    assert.deepEqual(accionesDesdeVector(undefined), quieto);
    assert.deepEqual(accionesDesdeVector({}), quieto);
    assert.deepEqual(accionesDesdeVector({ x: 0.05, y: -0.1 }), quieto);
    assert.deepEqual(accionesDesdeVector({ x: 'hola', y: [] }), quieto);
});

test('accionesDesdeVector respeta una zona muerta personalizada', () => {
    const vector = { x: 0, y: -0.3 };

    assert.equal(accionesDesdeVector(vector).adelante, true);
    assert.equal(accionesDesdeVector(vector, { zonaMuerta: 0.5 }).adelante, false);
});

test('accionesDesdeVector exige superar la zona de giro para girar', () => {
    // Desvío lateral chico: avanza pero no gira.
    const suave = accionesDesdeVector({ x: 0.35, y: -0.5 });
    assert.equal(suave.adelante, true);
    assert.equal(suave.girarDerecha, false);
    assert.equal(suave.girarIzquierda, false);

    // Pasada la zona de giro y con intención lateral, gira.
    const decidido = accionesDesdeVector({ x: 0.45, y: -0.5 });
    assert.equal(decidido.adelante, true);
    assert.equal(decidido.girarDerecha, true);

    const izquierda = accionesDesdeVector({ x: -0.45, y: 0.5 });
    assert.equal(izquierda.atras, true);
    assert.equal(izquierda.girarIzquierda, true);

    assert.equal(ZONA_GIRO_JOYSTICK, 0.4);
});

test('accionesDesdeVector prioriza el eje dominante', () => {
    // Muy adelante con poco lateral: recto, sin giro accidental.
    const recto = accionesDesdeVector({ x: 0.5, y: -1 });
    assert.equal(recto.adelante, true);
    assert.equal(recto.girarDerecha, false);

    // El lateral domina: gira además de avanzar.
    const curva = accionesDesdeVector({ x: 0.8, y: -0.4 });
    assert.equal(curva.adelante, true);
    assert.equal(curva.girarDerecha, true);

    assert.equal(RELACION_GIRO_JOYSTICK, 0.75);
});

test('accionesDesdeVector permite ajustar zona de giro y relación', () => {
    const vector = { x: 0.5, y: -0.2 };

    assert.equal(accionesDesdeVector(vector).girarDerecha, true);
    assert.equal(
        accionesDesdeVector(vector, { zonaGiro: 0.6 }).girarDerecha,
        false
    );

    const inclinado = { x: 0.45, y: -0.65 };
    assert.equal(accionesDesdeVector(inclinado).girarDerecha, false);
    assert.equal(
        accionesDesdeVector(inclinado, { relacionGiro: 0.5 }).girarDerecha,
        true
    );
});

test('suavizarVector arranca y corta en seco', () => {
    const reposo = vectorVacio();
    const activo = { x: 0.4, y: -0.8, activo: true };

    // Si el anterior estaba quieto, el nuevo vector pasa tal cual.
    assert.deepEqual(suavizarVector(reposo, activo), activo);
    // Soltar el joystick frena de inmediato.
    assert.deepEqual(suavizarVector(activo, reposo), reposo);
    // Sin vector nuevo válido también vuelve al reposo.
    assert.deepEqual(suavizarVector(activo, null), reposo);
});

test('suavizarVector aplica un promedio exponencial', () => {
    const resultado = suavizarVector(
        { x: 0, y: -1, activo: true },
        { x: 1, y: 0, activo: true },
        0.5
    );

    assert.deepEqual(resultado, { x: 0.5, y: -0.5, activo: true });
    assert.equal(SUAVIZADO_JOYSTICK, 0.35);

    // Por defecto usa el factor exportado.
    const porDefecto = suavizarVector(
        { x: 0, y: -1, activo: true },
        { x: 1, y: 0, activo: true }
    );
    assert.ok(Math.abs(porDefecto.x - 0.35) < 1e-9);
    assert.ok(Math.abs(porDefecto.y + 0.65) < 1e-9);
});

test('suavizarVector acota el factor y no muta las entradas', () => {
    const anterior = { x: 0, y: -1, activo: true };
    const nuevo = { x: 1, y: 0, activo: true };

    assert.deepEqual(
        suavizarVector(anterior, nuevo, 2),
        { x: 1, y: 0, activo: true }
    );
    assert.deepEqual(
        suavizarVector(anterior, nuevo, 0),
        { x: 0, y: -1, activo: true }
    );

    const conFactorInvalido = suavizarVector(anterior, nuevo, Number.NaN);
    assert.ok(Math.abs(conFactorInvalido.x - 0.35) < 1e-9);

    assert.deepEqual(anterior, { x: 0, y: -1, activo: true });
    assert.deepEqual(nuevo, { x: 1, y: 0, activo: true });
});
