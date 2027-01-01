# Nothing Graph Viz

[English](README.md)

Visualizadores 3D del grafo de conocimiento del código, con estética Nothing: negro puro,
blanco cálido, rojo como acento de estado, y los nodos dispuestos en formas reconocibles en
vez de una nube de puntos.

Los datos son reales — cada punto es una clase o función del proyecto, y las agrupaciones
salen del clustering Leiden que calcula [graphify](https://github.com/Graphify-Labs/graphify).

[![Ver el tráiler](docs/trailer.png)](https://github.com/ChichoXD/nothing-graph-viz/releases/download/trailer/trailer.mp4)

**[Ver el tráiler](https://github.com/ChichoXD/nothing-graph-viz/releases/tag/trailer)** (32 s, con sonido; el grafo que sale es inventado)

## Las dos formas

| | Forma | Qué codifica |
|---|---|---|
| `n-template.html` | La **N** de Nothing, como matriz de LEDs | Cada comunidad entera va a una de las tres barras; los nodos más conectados salen en rojo |
| `pokeball-template.html` | Una **pokeball** 3D | Comunidades repartidas entre los casquetes rojo y blanco; los hubs forman el botón central |

## Uso

Hace falta [Node.js](https://nodejs.org) y un `graph.json` generado por
[graphify](https://github.com/Graphify-Labs/graphify) (necesita Python y
[uv](https://docs.astral.sh/uv/)):

```bash
uv tool install graphifyy      # o: pipx install graphifyy
cd ruta/a/tu-proyecto
graphify . --code-only         # crea graphify-out/graph.json
```

Luego se combina la plantilla con esos datos:

```bash
git clone https://github.com/ChichoXD/nothing-graph-viz
cd nothing-graph-viz
node build-n.js                    # usa ./graphify-out/graph.json
node build-n.js ruta/a/graph.json  # o el que le pases
```

Y se abre con el servidor incluido:

```bash
node serve-n.js     # http://localhost:4174  (la N)
node serve.js       # http://localhost:4173  (la pokeball)
```

Arrastra para rotar, scroll para zoom, y al pasar el ratón por un punto sale de qué archivo es.

## Por qué hace falta un paso de build

Los datos del grafo se **incrustan dentro del HTML** en vez de cargarse con `fetch()`. Abriendo
el archivo como `file://`, un `fetch()` de un JSON vecino falla por CORS en Chrome y Edge, así
que el visualizador no se vería sin montar un servidor. Incrustándolos, el HTML generado
funciona con solo abrirlo — a cambio de pesar ~2 MB y de necesitar regenerarse cuando cambia
el código.

Por eso la plantilla y el archivo final están separados: la plantilla es lo que se edita (~20 KB,
legible), y `n-visualizer.html` es el resultado, que no se toca a mano.

## Cómo se coloca la N

El orden importa, y el intento ingenuo no funciona:

1. **Primero se rasteriza la letra.** Se recorre una rejilla y se marca qué celdas caen dentro
   del trazo de alguna de las tres barras, midiendo la distancia punto-segmento.
2. **La resolución se ajusta al número de nodos.** Se sube hasta que hay al menos tantas celdas
   como nodos, manteniendo la proporción de la letra.
3. **Cada comunidad va entera a una barra**, la que más hueco libre tenga. El código relacionado
   no queda partido entre barras.
4. **Los LEDs encendidos se eligen barajando**, no con un salto uniforme.

Los puntos 1 y 4 son correcciones de fallos reales, verificados en pantalla:

- **Colocar primero y encajar después no funciona.** La primera versión recorría cada barra con
  un parámetro continuo y buscaba la celda libre más cercana. Pero 456 nodos querían entrar en
  la barra izquierda, donde solo caben ~80 celdas, así que la búsqueda los empujaba cada vez más
  lejos y la N se deshacía en una nube.
- **El salto uniforme produce muaré.** Coger una celda de cada N con paso constante se sincroniza
  con el ancho de la fila y dibuja rayas diagonales que no significan nada. Se ve como un defecto
  de render. Barajar con semilla fija reparte los huecos de forma natural y da el mismo resultado
  en cada recarga, que hace falta para comparar capturas.

También se pasó de 4 capas de profundidad a 2: con cuatro, los nodos de distinta capa caen en la
misma posición vistos de frente y se tapan, así que solo se veía un cuarto de la rejilla.

## Licencia

MIT
