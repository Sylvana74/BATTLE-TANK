import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
    ZONA_MUERTA_JOYSTICK,
    ZONA_GIRO_JOYSTICK,
    RELACION_GIRO_JOYSTICK,
    SUAVIZADO_JOYSTICK,
    ZONA_MUERTA_APUNTADO,
    UMBRAL_DISPARO_APUNTADO,
    CURVA_APUNTADO,
    GIRO_APUNTADO_MIN,
    GIRO_APUNTADO_MAX,
    vectorVacio,
    normalizarVector,
    normalizarApuntado,
    avanzarAnguloApuntado,
    suavizarVector,
    accionesDesdeVector,
    movimientoDesdeVector
} from '../src/infraestructura/adaptadores/joystickTactil.js';
import { Tanque } from '../src/dominio/entidades/tanque.js';

test('vectorVacio está en reposo', () => {
    assert.deepEqual(vectorVacio(), { x: 0, y: 0, activo: false });
});

test('normalizarVector aplica la zona muerta', () => {
    assert.deepEqual(normalizarVector(0.1, 0.1), { x: 0, y: 0, activo: false });
    assert.deepEqual(
        normalizarVector(0, 0),
        { x: 0, y: 0, activo: false }
    );
    assert.equal(ZONA_MUERTA_JOYSTICK, 0.15);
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

test('normalizarApuntado aplica la zona muerta del 15%', () => {
    assert.equal(ZONA_MUERTA_APUNTADO, 0.15);
    assert.equal(UMBRAL_DISPARO_APUNTADO, 0.68);

    assert.deepEqual(normalizarApuntado(0.1, 0.1), {
        x: 0,
        y: 0,
        magnitud: 0,
        direccionX: 0,
        direccionY: 0,
        activo: false,
        disparar: false
    });

    const justoEnElBorde = normalizarApuntado(0.15, 0);
    assert.equal(justoEnElBorde.activo, true);
    assert.equal(justoEnElBorde.direccionX, 1);
    assert.equal(justoEnElBorde.direccionY, 0);
    assert.equal(justoEnElBorde.disparar, false);
});

test('normalizarApuntado aplica una curva amortiguada y conserva la dirección', () => {
    assert.equal(CURVA_APUNTADO, 1.8);

    const medio = normalizarApuntado(0.5, 0);
    assert.ok(medio.magnitud > 0);
    assert.ok(medio.magnitud < (0.5 - 0.15) / (1 - 0.15));
    assert.ok(Math.abs(medio.x - medio.magnitud) < 1e-9);

    const tresCuartos = normalizarApuntado(0.75, 0);
    assert.ok(tresCuartos.magnitud > medio.magnitud);

    const borde = normalizarApuntado(3, 4);
    assert.ok(Math.abs(borde.magnitud - 1) < 1e-9);
    assert.ok(Math.abs(borde.x - 0.6) < 1e-9);
    assert.ok(Math.abs(borde.y - 0.8) < 1e-9);
    assert.ok(Math.abs(borde.direccionX - 0.6) < 1e-9);
    assert.ok(Math.abs(borde.direccionY - 0.8) < 1e-9);
});

test('normalizarApuntado activa el disparo al superar el 68%', () => {
    assert.equal(normalizarApuntado(0.67, 0).disparar, false);
    assert.equal(normalizarApuntado(0.68, 0).disparar, true);
    assert.equal(normalizarApuntado(0, 0.69).disparar, true);
    assert.equal(normalizarApuntado(0.5, 0).disparar, false);
    assert.equal(normalizarApuntado(0.3, 0, { umbralDisparo: 0.25 }).disparar, true);
    assert.equal(normalizarApuntado(0.1, 0.1).disparar, false);
});

test('normalizarApuntado sanea entradas y opciones inválidas', () => {
    assert.deepEqual(normalizarApuntado(Number.NaN, Number.POSITIVE_INFINITY), {
        x: 0,
        y: 0,
        magnitud: 0,
        direccionX: 0,
        direccionY: 0,
        activo: false,
        disparar: false
    });

    const conOpcionesInvalidas = normalizarApuntado(1, 0, {
        zonaMuerta: Number.NaN,
        umbralDisparo: Number.NaN,
        curva: -2
    });
    assert.equal(conOpcionesInvalidas.activo, true);
    assert.ok(conOpcionesInvalidas.magnitud > 0);
    assert.equal(conOpcionesInvalidas.disparar, true);
});

test('avanzarAnguloApuntado amortigua el giro según la intensidad', () => {
    assert.equal(GIRO_APUNTADO_MIN, 90);
    assert.equal(GIRO_APUNTADO_MAX, 540);

    const lento = avanzarAnguloApuntado(0, 90, 0, 0.1);
    const rapido = avanzarAnguloApuntado(0, 90, 1, 0.1);
    assert.ok(Math.abs(lento - 9) < 1e-9);
    assert.ok(Math.abs(rapido - 54) < 1e-9);

    assert.equal(avanzarAnguloApuntado(350, 10, 1, 0.1), 10);
    assert.equal(avanzarAnguloApuntado(370, 90, 1, 0), 10);
    assert.equal(avanzarAnguloApuntado(Number.NaN, 90, 1, 0.1), 90);
    assert.equal(avanzarAnguloApuntado(45, Number.NaN, 1, 0.1), 45);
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

test('movimientoDesdeVector ignora el reposo y aplica la zona muerta del 15%', () => {
    const inactivo = { activo: false, direccion: null, intensidad: 0 };

    assert.deepEqual(movimientoDesdeVector(null), inactivo);
    assert.deepEqual(movimientoDesdeVector(undefined), inactivo);
    assert.deepEqual(movimientoDesdeVector({ x: 0.1, y: 0.1 }), inactivo);
    assert.deepEqual(movimientoDesdeVector({ x: 0.05, y: -0.1 }), inactivo);
    assert.deepEqual(movimientoDesdeVector({ x: 'hola', y: [] }), inactivo);
    assert.deepEqual(
        movimientoDesdeVector({ x: 0.2, y: 0 }, { zonaMuerta: 0.5 }),
        inactivo
    );
});

test('movimientoDesdeVector orienta hacia el dedo en los cuatro sentidos', () => {
    const arriba = movimientoDesdeVector({ x: 0, y: -1 });
    const derecha = movimientoDesdeVector({ x: 1, y: 0 });
    const abajo = movimientoDesdeVector({ x: 0, y: 1 });
    const izquierda = movimientoDesdeVector({ x: -1, y: 0 });

    assert.equal(arriba.activo, true);
    assert.ok(Math.abs(arriba.direccion - 0) < 1e-9);
    assert.ok(Math.abs(derecha.direccion - 90) < 1e-9);
    assert.ok(Math.abs(abajo.direccion - 180) < 1e-9);
    assert.ok(Math.abs(izquierda.direccion - 270) < 1e-9);
});

test('movimientoDesdeVector permite diagonales con intensidad proporcional', () => {
    const diagonal = movimientoDesdeVector({ x: 1, y: -1 });
    assert.ok(Math.abs(diagonal.direccion - 45) < 1e-9);
    assert.ok(Math.abs(diagonal.intensidad - 1) < 1e-9);

    const opuesta = movimientoDesdeVector({ x: -1, y: 1 });
    assert.ok(Math.abs(opuesta.direccion - 225) < 1e-9);

    const medio = movimientoDesdeVector({ x: 0, y: -0.5 });
    const casiLleno = movimientoDesdeVector({ x: 0, y: -0.9 });
    assert.ok(Math.abs(medio.intensidad - 0.5) < 1e-9);
    assert.ok(casiLleno.intensidad > medio.intensidad);
    assert.ok(casiLleno.intensidad <= 1);
});

test('Tanque gira y avanza hacia la dirección del joystick izquierdo', () => {
    const tanque = new Tanque({
        x: 500,
        y: 500,
        radio: 20,
        limites: { ancho: 1000, alto: 1000 }
    });

    for (let i = 0; i < 8; i += 1) {
        tanque.actualizar(0.1, { direccion: 90, intensidad: 1 });
    }

    assert.ok(Math.abs(tanque.anguloCasco - 90) < 1e-9);
    assert.ok(tanque.velocidad > 0);

    const xAntes = tanque.x;
    tanque.actualizar(0.1, { direccion: 90, intensidad: 1 });
    assert.ok(tanque.x > xAntes);
});

test('Tanque escala la velocidad con la intensidad del joystick', () => {
    const lento = new Tanque({
        x: 500,
        y: 500,
        radio: 20,
        limites: { ancho: 1000, alto: 1000 }
    });
    const rapido = new Tanque({
        x: 500,
        y: 500,
        radio: 20,
        limites: { ancho: 1000, alto: 1000 }
    });

    for (let i = 0; i < 10; i += 1) {
        lento.actualizar(0.1, { direccion: 0, intensidad: 0.5 });
        rapido.actualizar(0.1, { direccion: 0, intensidad: 1 });
    }

    assert.ok(lento.velocidad > 0);
    assert.ok(rapido.velocidad > lento.velocidad);
    assert.ok(Math.abs(lento.velocidad - 90) < 1e-9);
    assert.ok(Math.abs(rapido.velocidad - 180) < 1e-9);
});

test('el control de teclado del Tanque sigue igual sin entrada direccional', () => {
    const tanque = new Tanque({
        x: 500,
        y: 500,
        radio: 20,
        limites: { ancho: 1000, alto: 1000 }
    });

    tanque.actualizar(0.1, { adelante: true });
    assert.ok(tanque.velocidad > 0);
    assert.equal(tanque.anguloCasco, 0);

    const yAntes = tanque.y;
    tanque.actualizar(0.1, { adelante: true, girarDerecha: true });
    assert.ok(tanque.anguloCasco > 0);
    assert.ok(tanque.y < yAntes);
});
