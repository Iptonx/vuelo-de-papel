# Vuelo de papel

Un avión de papel vuela **dentro de un cuaderno**: las montañas son hojas arrugadas y los obstáculos son lápices, libros, reglas y bolas de papel. Mientras más lejos llegas, más rápido va.

Juego 3D para el navegador, hecho con [Three.js](https://threejs.org), que parece dibujado a mano.

**[▶ Jugar ahora](https://iptonx.github.io/vuelo-de-papel/)** (en computadora o celular, sin instalar nada)

![Pantalla de inicio de Vuelo de papel](docs/inicio.jpg)

## El cuaderno cambia de hoja

| | |
| --- | --- |
| ![Vuelo sobre papel rayado](docs/rayado.jpg) | ![Vuelo sobre papel cuadriculado](docs/cuadriculado.jpg) |
| ![Vuelo sobre papel con puntos](docs/puntos.jpg) | ![Vuelo sobre una hoja azul oscuro](docs/noche.jpg) |

Cuando te estrellas, el avión se arruga y te ponen nota sobre 20, como en el cole:

![Hoja con la nota final](docs/final.jpg)

## Cómo se juega

| Acción | Computadora | Celular |
| --- | --- | --- |
| Volar | Mover el mouse, o flechas o `W` `A` `S` `D` | Deslizar el dedo |
| Pausa | `Esc` o `P` | Botón Pausa |
| Despegar o volver a jugar | `Espacio` o `Enter` | Botón |

**Puntos**

- 1 por cada metro.
- 5 por cada estrella.
- 25 por pasar por el medio de una cinta.
- 10 por salvarte por un pelo.

Tu récord se guarda en el navegador.

## Probarlo

Necesitas [Node.js](https://nodejs.org).

```bash
npm install
npm run dev     # http://localhost:5201
npm run build   # deja todo el juego en dist/index.html
```

`dist/index.html` es un solo archivo: se abre con doble clic y funciona sin internet.

## Por dentro

Los dibujos, el terreno y los sonidos se generan con código: no hay imágenes ni audios descargados.

| Archivo | Qué tiene |
| --- | --- |
| `src/main.js` | Vuelo, obstáculos, puntaje y controles |
| `src/dibujo.js` | Estilo de cuaderno y modelos |
| `src/sonido.js` | Viento, notas y papel arrugado |

## Otras webs de la serie

[Mini planeta](https://github.com/Iptonx/mini-planeta) · [Sombra secreta](https://github.com/Iptonx/sombra-secreta) · [Bolaza](https://github.com/Iptonx/bolaza) · [Tumbatodo](https://github.com/Iptonx/tumbatodo)
