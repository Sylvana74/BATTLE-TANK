# 🛡️ BATTLE TANK

Juego web de combate táctico de tanques con vista cenital (**top-down 2D**), desarrollado en JavaScript puro bajo arquitectura MVC y Web Components. Pensado para entrar a jugar directamente desde el navegador sin descargas, instalaciones ni registros.

🔗 **Demo en vivo:** [https://battle-tank-mauve.vercel.app](https://battle-tank-mauve.vercel.app)

---

## 🎮 Modos de Juego

* **Supervivencia (1 Jugador):** Enfrentá oleadas progresivas de tanques enemigos, recolectá recursos y mejorá tu blindaje, velocidad y armamento entre rondas.
* **Duelo 1v1:** Combate directo por rondas y vidas con aparición dinámica de *power-ups* en el campo de batalla.
* **Co-op Local (2 Jugadores):** Partida cooperativa en la misma computadora utilizando teclado dividido.
* **Multijugador Online P2P:** Creación y unión a salas remotas en tiempo real mediante conexión *peer-to-peer* (WebRTC nativo) e intercambio de códigos de oferta/respuesta copiables, sin servidor de señalización propio. Usa STUN público y admite TURN configurable para redes restrictivas.

---

## 🗺️ Mapas Disponibles

1. **Claro del bosque:** Terreno abierto con cobertura natural y rutas de flanqueo.
2. **Puesto avanzado:** Base táctica con pasillos estrechos y puntos de control.
3. **Dunas abiertas:** Escenario desértico de largo alcance y alta movilidad.
4. **Fuerte del desierto:** Estructura fortificada ideal para emboscadas y combate cercano.
5. **Centro urbano:** Calles y bloques destructibles que exigen precisión y cobertura.

---

## 🕹️ Controles

### Jugador 1 (o modo individual)
* **Movimiento:** `W` `A` `S` `D` o `Flechas de dirección`
* **Apuntar:** `Mouse` (o dirección del tanque según modo)
* **Disparar:** `Clic izquierdo` o `Barra espaciadora`
* **Recargar:** `R` o tocar/clic sobre el indicador de vida/munición del HUD (recarga manual de ~1.8 s que llena el cargador)

### Jugador 2 (Co-op Local)
* **Movimiento:** `Flechas de dirección`
* **Disparar:** `Enter` / `Ctrl derecho`

### Controles táctiles (móvil / tablet)
* **Joystick izquierdo:** orienta el tanque hacia la dirección del dedo y avanza de forma proporcional a la inclinación (zona muerta del 15%).
* **Joystick derecho (Twin-Stick):** apuntar la torreta con zona muerta del 15% y respuesta amortiguada; toda la zona media permite apuntar con precisión y recién al empujarlo al 68% o más hacia el borde se dispara de forma continua en esa dirección mientras se mantenga presionado.
* **Recarga:** el arma recupera munición lentamente con el tiempo, se acelera cuando queda poca munición y recupera aún más rápido con el cargador vacío (una bala cada 0.65 s hasta 8 balas). Tocá el indicador de munición para pedir la recarga manual rápida.
* Cada baja de enemigo otorga **+4 balas** al tanque cuyo disparo o explosión provocó la muerte.
* En apaisado los joysticks se muestran compactos y semitransparentes para liberar la arena de juego.

*(Los controles de escritorio con teclado y mouse se mantienen sin cambios).*

### HUD, menú y radar
* **Menú ⋮ (arriba a la derecha):** `Audio` silencia o reactiva todo el sonido (equivalente a `M`), `Controles / Ajustes` abre la ayuda de controles y los volúmenes de general, música y efectos, y `Pausa` detiene la partida (`P` o `Escape`). El menú se cierra al elegir una opción o tocar fuera.
* **HUD adaptativo:** en escritorio se conserva la barra de vida y el detalle multilínea; en móvil vertical y apaisado se usa un HUD compacto de dos líneas (vida y munición, más oleada/enemigos/puntos o marcador de duelo).
* **Aviso sin munición:** si intentás disparar con 0 balas, el texto de munición del HUD se resalta brevemente en naranja y queda el aviso persistente `RECARGANDO...` / `RELOADING...` en la línea de munición hasta que el cargador se rellene.
* **Radar:** minimapa de `108×108 px` en escritorio y `74×74 px` en móvil/apaisado. Muestra el contorno del mapa, los muros activos, los enemigos rojos, los power-ups (verdes o dorados), el jugador local en celeste y un aliado en celeste claro. Se oculta en las pantallas de menú, pausa, mejoras y fin.
* **Aviso de oleada:** al comenzar las oleadas 2, 3, 4… aparece un banner central `WAVE n` / `OLEADA n` durante 2 segundos. En modo online también se muestra en ambos clientes.
* En apaisado de poca altura los joysticks táctiles quedan en `80×80 px`, semitransparentes, y respetan las zonas seguras del dispositivo.

---

## 🛠️ Stack Tecnológico y Arquitectura

* **Frontend:** HTML5, CSS3, JavaScript (ES6+ Vanilla JS)
* **Renderizado y Audio:** HTML5 Canvas 2D, Web Audio API (efectos de impacto y volumen espacial)
* **Multijugador:** WebRTC nativo (canal de datos P2P + señalización manual oferta/respuesta), STUN público y TURN configurable
* **Arquitectura:** Separación estricta por capas (**Dominio**, **Infraestructura**, **Presentación**) bajo patrón MVC y Web Components nativos:
  ```text
  ├── index.html          # Punto de entrada de la aplicación
  ├── css/                # Estilos de interfaz y HUD responsivo
  ├── assets/             # Sprites, texturas de biomas y efectos sonoros
  ├── lib/                # Librerías externas (PeerJS)
  └── src/
      ├── main.js         # Inicialización del ciclo de juego
      ├── dominio/        # Lógica de reglas, ángulos, armas y mejoras
      ├── infraestructura/# Adaptadores de entrada (teclado/táctil), audio y red P2P
      └── presentacion/   # Controladores, vistas de Canvas, HUD y configuración JSON de niveles
  ```

---

## 🚀 Cómo correr el proyecto

```bash
npm test        # Suite de pruebas (Node --test)
npm run serve   # Servidor local en http://localhost:8080
```

### Configurar TURN (redes restrictivas)

Por defecto se usa STUN público. Si alguno de los jugadores está detrás de un NAT simétrico o una red corporativa, hace falta un TURN. Se configura sin tocar el código, antes de cargar `src/main.js`:

```html
<script>
  window.BATTLE_TANK_ICE_SERVERS = [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'turn:turn.midominio.com:3478', username: 'usuario', credential: 'clave' }
  ];
</script>
```

Si la lista está vacía o es inválida, el juego cae al STUN por defecto. La señalización manual intercambia el SDP una sola vez, así que se espera a que ICE termine de reunir candidatos (hasta 10 s) en vez de usar trickle ICE.
