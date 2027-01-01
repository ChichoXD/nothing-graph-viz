// Combina n-template.html + un graph.json en n-visualizer.html.
// Uso: node build-n.js [ruta/al/graph.json]
// Por defecto usa ./graphify-out/graph.json
const fs = require('fs');
const path = require('path');

const DEFAULT_GRAPH = path.join(process.cwd(), 'graphify-out', 'graph.json');

const graphPath = process.argv[2] || DEFAULT_GRAPH;
const templatePath = path.join(__dirname, 'n-template.html');
const outPath = path.join(__dirname, 'n-visualizer.html');

if (!fs.existsSync(graphPath)) {
  console.error('No existe el grafo:', graphPath);
  console.error('Genéralo con: graphify . --code-only');
  process.exit(1);
}

const template = fs.readFileSync(templatePath, 'utf-8');
const graphRaw = fs.readFileSync(graphPath, 'utf-8');
const parsed = JSON.parse(graphRaw); // valida antes de incrustar

const inject = `<script>\n        window.__GRAPH_DATA__ = ${graphRaw};\n    <\/script>`;
const html = template.replace('<!-- __GRAPH_DATA_PLACEHOLDER__ -->', inject);

if (html === template) {
  console.error('No se encontró el marcador __GRAPH_DATA_PLACEHOLDER__ en la plantilla');
  process.exit(1);
}

fs.writeFileSync(outPath, html);
console.log('n-visualizer.html regenerado');
console.log('  nodos:', (parsed.nodes || []).length);
console.log('  tamaño:', (fs.statSync(outPath).size / 1024 / 1024).toFixed(2), 'MB');
