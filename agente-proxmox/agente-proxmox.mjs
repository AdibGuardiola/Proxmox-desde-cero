// Agente local para Proxmox: un modelo de Ollama + herramientas que llaman a la API de Proxmox.
// Uso: node --env-file=config.txt agente-proxmox.mjs
//
// SEGURIDAD
// - Las acciones que cambian algo (arrancar, apagar, crear) siempre te piden confirmación
//   en la terminal. La confirmación la pide este programa, no el modelo: el modelo no puede saltársela.
// - No hay herramienta para borrar máquinas: eso hazlo tú desde la web de Proxmox.
import https from 'node:https';
import { randomBytes } from 'node:crypto';
import readline from 'node:readline/promises';
import { stdin, stdout } from 'node:process';

const PROXMOX = (process.env.PROXMOX_URL || 'https://192.168.0.200:8006').replace(/\/$/, '');
const TOKEN = process.env.PROXMOX_TOKEN; // formato: root@pam!agente=EL-SECRETO
const OLLAMA = process.env.OLLAMA_URL || 'http://localhost:11434';
const MODELO = process.env.OLLAMA_MODEL || 'qwen3:4b-instruct';
const RED = process.env.PROXMOX_RED || 'vmbr1'; // red de los contenedores nuevos

if (!TOKEN || TOKEN.includes('PEGA-AQUI')) {
  console.log('Falta el token de Proxmox. Ábrelo con: notepad config.txt');
  process.exit(1);
}

const terminal = readline.createInterface({ input: stdin, output: stdout });
terminal.on('close', () => process.exit(0)); // Ctrl+C o fin de la entrada: salir sin error

// ---------------------------------------------------------------------------
// Llamadas a la API de Proxmox
// Proxmox usa un certificado propio (autofirmado), por eso aceptamos ese certificado
// SOLO en estas llamadas. En un servidor de verdad se instala un certificado válido.
// ---------------------------------------------------------------------------
const agenteHttps = new https.Agent({ rejectUnauthorized: false });

function proxmox(metodo, ruta, datos) {
  const cuerpo = datos ? new URLSearchParams(datos).toString() : null;
  return new Promise((resolver, rechazar) => {
    const peticion = https.request(
      `${PROXMOX}/api2/json${ruta}`,
      {
        method: metodo,
        agent: agenteHttps,
        headers: {
          Authorization: `PVEAPIToken=${TOKEN}`,
          ...(cuerpo ? { 'Content-Type': 'application/x-www-form-urlencoded', 'Content-Length': Buffer.byteLength(cuerpo) } : {}),
        },
        timeout: 20000,
      },
      (respuesta) => {
        let texto = '';
        respuesta.on('data', (trozo) => (texto += trozo));
        respuesta.on('end', () => {
          if (respuesta.statusCode === 401) return rechazar(new Error('Proxmox rechaza el token: revisa PROXMOX_TOKEN en config.txt'));
          if (respuesta.statusCode >= 400) return rechazar(new Error(`Proxmox respondió ${respuesta.statusCode}: ${respuesta.statusMessage} ${texto.slice(0, 200)}`));
          try { resolver(JSON.parse(texto).data); } catch { resolver(texto); }
        });
      }
    );
    peticion.on('timeout', () => peticion.destroy(new Error('Proxmox no responde (¿está encendida la máquina virtual?)')));
    peticion.on('error', (e) => rechazar(new Error(`No llego a Proxmox en ${PROXMOX}: ${e.message}`)));
    if (cuerpo) peticion.write(cuerpo);
    peticion.end();
  });
}

const gb = (bytes) => Math.round((bytes / 1024 ** 3) * 10) / 10;
let nodoCache;
async function nodo() {
  nodoCache ??= (await proxmox('GET', '/nodes'))[0].node;
  return nodoCache;
}

async function buscarMaquina(identificador) {
  const maquinas = await proxmox('GET', '/cluster/resources?type=vm');
  const id = String(identificador).trim().toLowerCase();
  const m = maquinas.find((x) => String(x.vmid) === id || (x.name ?? '').toLowerCase() === id);
  if (!m) throw new Error(`No encuentro ninguna máquina "${identificador}". Usa ver_maquinas para ver la lista.`);
  return m;
}

// Devuelve el volid de la plantilla descargada que encaje con el texto (o null)
async function plantillaDescargada(texto) {
  const n = await nodo();
  const descargadas = await proxmox('GET', `/nodes/${n}/storage/local/content?content=vztmpl`);
  const buscado = String(texto ?? '').toLowerCase().split('/').pop().replace(/\.tar\..*$/, '');
  const p = descargadas.find((d) => d.volid.toLowerCase().includes(buscado));
  return p ? p.volid : null;
}

async function confirmar(texto) {
  const respuesta = await terminal.question(`\n⚠️  ${texto}\n   ¿Lo hago? (s/n): `);
  return ['s', 'si', 'sí', 'y', 'yes'].includes(respuesta.trim().toLowerCase());
}

// ---------------------------------------------------------------------------
// Herramientas del agente
// ---------------------------------------------------------------------------
const funciones = {
  async ver_resumen() {
    const n = await nodo();
    const s = await proxmox('GET', `/nodes/${n}/status`);
    return {
      servidor: n,
      cpu_uso: `${Math.round(s.cpu * 100)} %`,
      nucleos: s.cpuinfo?.cpus,
      ram: `${gb(s.memory.used)} GB usados de ${gb(s.memory.total)} GB`,
      disco_raiz: `${gb(s.rootfs.used)} GB usados de ${gb(s.rootfs.total)} GB`,
      encendido_desde: `${Math.round(s.uptime / 60)} minutos`,
      version: s.pveversion,
    };
  },

  async ver_maquinas() {
    const maquinas = await proxmox('GET', '/cluster/resources?type=vm');
    if (maquinas.length === 0) return { mensaje: 'No hay ninguna máquina virtual ni contenedor todavía.' };
    return maquinas.map((m) => ({
      id: m.vmid,
      nombre: m.name,
      tipo: m.type === 'lxc' ? 'contenedor' : 'máquina virtual',
      estado: m.status === 'running' ? 'encendida' : 'apagada',
      ram_max: `${gb(m.maxmem)} GB`,
    }));
  },

  async ver_plantillas() {
    const n = await nodo();
    const descargadas = await proxmox('GET', `/nodes/${n}/storage/local/content?content=vztmpl`);
    const disponibles = await proxmox('GET', `/nodes/${n}/aplinfo`);
    return {
      descargadas: descargadas.map((p) => p.volid),
      disponibles_para_descargar: disponibles
        .filter((p) => p.section === 'system')
        .map((p) => p.template)
        .slice(0, 20),
    };
  },

  async descargar_plantilla({ plantilla }) {
    // El modelo a veces pasa el nombre completo (local:vztmpl/...): nos quedamos con el archivo
    plantilla = String(plantilla).split('/').pop();
    const ya = await plantillaDescargada(plantilla);
    if (ya) return { ya_descargada: ya, nota: 'No hace falta descargarla. Usa este nombre en crear_contenedor.' };
    if (!(await confirmar(`Descargar la plantilla ${plantilla} en Proxmox (necesita internet en Proxmox)`))) {
      return { cancelado: 'El usuario ha dicho que no.' };
    }
    const n = await nodo();
    await proxmox('POST', `/nodes/${n}/aplinfo`, { storage: 'local', template: plantilla });
    return { descargando: plantilla, nota: 'Tarda uno o dos minutos. Luego usa ver_plantillas para comprobarlo.' };
  },

  async arrancar_maquina({ maquina }) {
    const m = await buscarMaquina(maquina);
    if (m.status === 'running') return { mensaje: `${m.name} ya está encendida.` };
    if (!(await confirmar(`Encender ${m.name} (id ${m.vmid})`))) return { cancelado: 'El usuario ha dicho que no.' };
    await proxmox('POST', `/nodes/${m.node}/${m.type}/${m.vmid}/status/start`);
    return { encendiendo: m.name };
  },

  async apagar_maquina({ maquina }) {
    const m = await buscarMaquina(maquina);
    if (m.status !== 'running') return { mensaje: `${m.name} ya está apagada.` };
    if (!(await confirmar(`Apagar ${m.name} (id ${m.vmid}) de forma ordenada`))) return { cancelado: 'El usuario ha dicho que no.' };
    await proxmox('POST', `/nodes/${m.node}/${m.type}/${m.vmid}/status/shutdown`);
    return { apagando: m.name };
  },

  async crear_contenedor({ nombre, plantilla, ram_mb = 512, nucleos = 1, disco_gb = 8 }) {
    const n = await nodo();
    // Acepta "debian", "debian-12" o el nombre completo: busca la plantilla descargada que encaje
    const encontrada = await plantillaDescargada(plantilla);
    if (!encontrada) throw new Error(`No hay ninguna plantilla descargada que encaje con "${plantilla}". Mira ver_plantillas y descárgala primero.`);
    plantilla = encontrada;
    const ram = Math.min(Number(ram_mb) || 512, 4096);
    const disco = Math.min(Number(disco_gb) || 8, 32);
    const cpus = Math.min(Number(nucleos) || 1, 2);
    const nombreLimpio = String(nombre).toLowerCase().replace(/[^a-z0-9-]/g, '-').slice(0, 30);
    if (!(await confirmar(`Crear el contenedor "${nombreLimpio}" con ${plantilla}, ${ram} MB de RAM, ${cpus} núcleo(s) y ${disco} GB de disco`))) {
      return { cancelado: 'El usuario ha dicho que no.' };
    }
    const vmid = await proxmox('GET', '/cluster/nextid');
    // La contraseña se enseña solo en tu terminal: no se le pasa al modelo.
    const clave = randomBytes(6).toString('base64url');
    await proxmox('POST', `/nodes/${n}/lxc`, {
      vmid,
      hostname: nombreLimpio,
      ostemplate: plantilla,
      memory: ram,
      cores: cpus,
      rootfs: `local-lvm:${disco}`,
      // Red interna vmbr1 (10.10.10.0/24): cada contenedor recibe la IP 10.10.10.<id>.
      // Así funciona aunque Proxmox esté en VirtualBox con wifi. Con PROXMOX_RED=vmbr0 usa el router de casa (DHCP).
      ...(RED === 'vmbr1'
        ? { net0: `name=eth0,bridge=vmbr1,ip=10.10.10.${vmid}/24,gw=10.10.10.1`, nameserver: '8.8.8.8' }
        : { net0: `name=eth0,bridge=${RED},ip=dhcp` }),
      password: clave,
      unprivileged: 1,
      start: 1,
    });
    console.log(`\n🔑 Contraseña de root del contenedor ${nombreLimpio} (id ${vmid}): ${clave}   ← apúntala\n`);
    return { creado: nombreLimpio, id: vmid, ip: RED === 'vmbr1' ? `10.10.10.${vmid}` : 'por DHCP', nota: 'Se está creando y arrancará solo. La contraseña se ha mostrado al usuario en pantalla.' };
  },
};

const p = (properties, required = Object.keys(properties)) => ({ type: 'object', properties, required });
const herramientas = [
  ['ver_resumen', 'Estado del servidor Proxmox: CPU, RAM, disco y versión', p({})],
  ['ver_maquinas', 'Lista las máquinas virtuales y contenedores con su estado', p({})],
  ['ver_plantillas', 'Plantillas de contenedor descargadas y disponibles para descargar', p({})],
  ['descargar_plantilla', 'Descarga una plantilla de contenedor (usa el nombre exacto de ver_plantillas)', p({ plantilla: { type: 'string' } })],
  ['arrancar_maquina', 'Enciende una máquina o contenedor por su id o nombre', p({ maquina: { type: 'string' } })],
  ['apagar_maquina', 'Apaga de forma ordenada una máquina o contenedor por su id o nombre', p({ maquina: { type: 'string' } })],
  [
    'crear_contenedor',
    'Crea y arranca un contenedor Linux. plantilla debe ser un volid de las descargadas, por ejemplo local:vztmpl/debian-12-standard_12.7-1_amd64.tar.zst',
    p(
      {
        nombre: { type: 'string' },
        plantilla: { type: 'string' },
        ram_mb: { type: 'number' },
        nucleos: { type: 'number' },
        disco_gb: { type: 'number' },
      },
      ['nombre', 'plantilla']
    ),
  ],
].map(([name, description, parameters]) => ({ type: 'function', function: { name, description, parameters } }));

// ---------------------------------------------------------------------------
// El bucle del agente
// ---------------------------------------------------------------------------
const mensajes = [
  {
    role: 'system',
    content: [
      'Eres un asistente que administra un servidor Proxmox de pruebas. Respondes en español, breve.',
      'Usa SIEMPRE las herramientas para consultar o cambiar algo; nunca inventes datos.',
      'Para crear un contenedor necesitas una plantilla descargada: compruébalo con ver_plantillas.',
      'Cuando te pidan crear algo, LLAMA a crear_contenedor. Nunca digas que algo se ha hecho o se va a hacer sin haber llamado a la herramienta.',
      'Si una herramienta devuelve "cancelado", no insistas. Si devuelve un error, explícalo con tus palabras.',
      'No puedes borrar máquinas: si te lo piden, di que se hace desde la web de Proxmox.',
      'Escribe en texto plano, sin markdown.',
    ].join('\n'),
  },
];

async function preguntarModelo() {
  let r;
  try {
    r = await fetch(`${OLLAMA}/api/chat`, {
      method: 'POST',
      body: JSON.stringify({ model: MODELO, messages: mensajes, tools: herramientas, stream: false, think: false }),
    });
  } catch {
    throw new Error(`No puedo hablar con Ollama en ${OLLAMA}. ¿Está abierto?`);
  }
  const datos = await r.json();
  if (datos.error) throw new Error(`Ollama: ${datos.error}`);
  return datos.message;
}

async function turno(texto) {
  mensajes.push({ role: 'user', content: texto });
  for (let vuelta = 0; vuelta < 6; vuelta++) {
    const message = await preguntarModelo();
    mensajes.push(message);
    if (!message.tool_calls?.length) {
      console.log(`\n🤖 ${message.content.trim()}\n`);
      return;
    }
    for (const llamada of message.tool_calls) {
      const nombre = llamada.function.name;
      const args = llamada.function.arguments ?? {};
      console.log(`🔧 ${nombre} ${JSON.stringify(args)}`);
      let resultado;
      try {
        if (!funciones[nombre]) throw new Error(`No existe la herramienta ${nombre}`);
        resultado = await funciones[nombre](args);
      } catch (error) {
        resultado = { error: error.message };
      }
      mensajes.push({ role: 'tool', tool_name: nombre, content: JSON.stringify(resultado) });
    }
  }
  console.log('\n🤖 No he podido terminar. ¿Puedes decirlo de otra forma?\n');
}

console.log(`Agente Proxmox · modelo local ${MODELO} · servidor ${PROXMOX}`);
console.log('Escribe lo que quieras hacer. Para salir, escribe "salir".\n');

// Comprobación inicial de la conexión
try {
  const n = await nodo();
  console.log(`✅ Conectado a Proxmox (servidor "${n}")\n`);
} catch (error) {
  console.log(`❌ ${error.message}\n`);
}

while (true) {
  const texto = (await terminal.question('Tú: ')).trim();
  if (!texto) continue;
  if (['salir', 'exit', 'adios', 'adiós'].includes(texto.toLowerCase())) break;
  try {
    await turno(texto);
  } catch (error) {
    console.log(`\n❌ ${error.message}\n`);
  }
}
terminal.close();
