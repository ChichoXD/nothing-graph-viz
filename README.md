# Nothing Graph Viz

[Español](README.es.md)

Your codebase as a 3D dot matrix. Every dot is a real class or function from a
[graphify](https://github.com/Graphify-Labs/graphify) knowledge graph, arranged as the
Nothing **N** or as a pokeball instead of the usual point cloud.

[![Watch the trailer](docs/trailer.png)](https://github.com/ChichoXD/nothing-graph-viz/releases/download/trailer/trailer.mp4)

**[Watch the trailer](https://github.com/ChichoXD/nothing-graph-viz/releases/tag/trailer)** (32 s, with sound; the graph in it is invented)

| N | Pokeball |
|---|---|
| ![The N made of white dots, with the most connected nodes in red](docs/n.png) | ![A pokeball made of red and white dots](docs/pokeball.png) |

## What the shapes mean

- **N:** each graphify community goes whole into one of the three bars, so related code stays
  together. The most connected nodes are red.
- **Pokeball:** communities are split between the red and white halves, and the most connected
  nodes form the centre button.

## Use it

You need [Node.js](https://nodejs.org) and a `graph.json` made by
[graphify](https://github.com/Graphify-Labs/graphify). There are no npm dependencies.

**1. Make the graph of your project** (graphify needs Python and [uv](https://docs.astral.sh/uv/)):

```bash
uv tool install graphifyy      # or: pipx install graphifyy
cd path/to/your-project
graphify . --code-only         # writes graphify-out/graph.json
```

**2. Turn it into a shape:**

```bash
git clone https://github.com/ChichoXD/nothing-graph-viz
cd nothing-graph-viz

node build-n.js path/to/your-project/graphify-out/graph.json   # the N
node build.js path/to/your-project/graphify-out/graph.json     # the pokeball
```

**3. Open** the generated `n-visualizer.html` or `pokeball-visualizer.html`. Drag to rotate, scroll to
zoom, hover a dot to see which file it comes from. Three.js and the font load from a CDN, so you
need to be online.

The generated HTML contains your graph, including file paths and function names. Think before
sharing it if the code is private.

The on-screen labels are in Spanish.

## The trailer

Its source is in `trailer/`: plain WebGL2, rendered frame by frame. You need Chrome, ffmpeg and,
for the sound, Python with numpy.

```bash
python trailer/audio.py              # writes audio.wav
node trailer/render.js               # writes trailer.mp4
node trailer/render.js --preview     # or just watch it in the browser
```

## Not affiliated

Fan project, not affiliated with Nothing, Nintendo, The Pokémon Company or Graphify.

## License

[MIT](LICENSE)
