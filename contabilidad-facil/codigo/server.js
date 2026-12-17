// Contabilidad fácil: un servidor Express que guarda los movimientos en datos.json
import express from 'express';
import fs from 'node:fs';

const app = express();
const ARCHIVO = 'datos.json';

// Lee la lista de movimientos del archivo (si no existe, la lista está vacía)
function leer() {
  if (!fs.existsSync(ARCHIVO)) return [];
  return JSON.parse(fs.readFileSync(ARCHIVO, 'utf8'));
}

// Guarda la lista de movimientos en el archivo
function guardar(movimientos) {
  fs.writeFileSync(ARCHIVO, JSON.stringify(movimientos, null, 2));
}

app.use(express.json()); // para entender los datos que envía el navegador
app.use(express.static('public')); // sirve index.html, estilos.css y app.js

// 1. Ver todos los movimientos
app.get('/api/movimientos', (req, res) => {
  res.json(leer());
});

// 2. Añadir un movimiento
app.post('/api/movimientos', (req, res) => {
  const concepto = String(req.body.concepto || '').trim();
  const importe = Number(req.body.importe);
  const tipo = req.body.tipo;

  if (!concepto || !(importe > 0) || (tipo !== 'ingreso' && tipo !== 'gasto')) {
    return res.status(400).json({ error: 'Escribe un concepto y un importe mayor que 0' });
  }

  const nuevo = {
    id: Date.now(),
    fecha: new Date().toISOString().slice(0, 10), // "2026-12-13"
    concepto,
    importe,
    tipo,
  };
  const movimientos = leer();
  movimientos.push(nuevo);
  guardar(movimientos);
  res.json(nuevo);
});

// 3. Borrar un movimiento
app.delete('/api/movimientos/:id', (req, res) => {
  const id = Number(req.params.id);
  const movimientos = leer().filter((m) => m.id !== id);
  guardar(movimientos);
  res.json({ ok: true });
});

app.listen(3000, () => {
  console.log('Contabilidad en marcha: http://localhost:3000');
});
