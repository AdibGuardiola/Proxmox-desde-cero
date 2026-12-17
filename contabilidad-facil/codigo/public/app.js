// JavaScript del navegador: pide los datos al servidor y los pinta en la página

const formulario = document.querySelector('#formulario');
const lista = document.querySelector('#lista');

// Convierte un número en euros: 1234.5 → "1.234,50 €"
function euros(numero) {
  return numero.toLocaleString('es-ES', { style: 'currency', currency: 'EUR' });
}

// Pide los movimientos al servidor y los pinta
async function cargar() {
  const respuesta = await fetch('/api/movimientos');
  const movimientos = await respuesta.json();
  pintar(movimientos);
}

// Dibuja la lista y calcula los totales
function pintar(movimientos) {
  let ingresos = 0;
  let gastos = 0;
  lista.innerHTML = '';

  for (const m of movimientos) {
    if (m.tipo === 'ingreso') ingresos += m.importe;
    else gastos += m.importe;

    // Cada movimiento es un <li> con texto, importe y botón de borrar
    const li = document.createElement('li');
    li.className = m.tipo;

    const texto = document.createElement('span');
    texto.textContent = `${m.fecha} · ${m.concepto}`;

    const cantidad = document.createElement('strong');
    cantidad.textContent = (m.tipo === 'gasto' ? '-' : '+') + euros(m.importe);

    const borrar = document.createElement('button');
    borrar.textContent = '✕';
    borrar.onclick = () => borrarMovimiento(m.id);

    li.append(texto, cantidad, borrar);
    lista.prepend(li); // prepend: el más nuevo arriba
  }

  document.querySelector('#ingresos').textContent = euros(ingresos);
  document.querySelector('#gastos').textContent = euros(gastos);
  document.querySelector('#saldo').textContent = euros(ingresos - gastos);
}

// Al pulsar "Añadir": envía el movimiento al servidor
formulario.addEventListener('submit', async (evento) => {
  evento.preventDefault(); // que no recargue la página

  const movimiento = {
    concepto: document.querySelector('#concepto').value,
    importe: Number(document.querySelector('#importe').value),
    tipo: document.querySelector('#tipo').value,
  };

  await fetch('/api/movimientos', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(movimiento),
  });

  formulario.reset();
  cargar();
});

// Borra un movimiento
async function borrarMovimiento(id) {
  await fetch(`/api/movimientos/${id}`, { method: 'DELETE' });
  cargar();
}

cargar(); // al abrir la página
