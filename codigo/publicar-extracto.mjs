// Publica el plugin «Gaia Studio · Oficina 3D» en el WordPress de Hostinger por SSH.
//
//   npm run publicar               genera el zip, muestra qué cambia y pide confirmación;
//                                  luego respalda, sube, instala, purga la caché y verifica
//                                  (si la verificación falla, restaura el respaldo solo)
//   npm run publicar:probar        prueba la conexión y las rutas del servidor
//   npm run publicar:respaldos     lista los respaldos del servidor
//   npm run publicar:restaurar     vuelve al respaldo más reciente (o: -- <nombre del respaldo>)
//
// Datos de conexión: publicar.config.json (local, fuera del zip). Llave: ~/.ssh/gaia_hostinger.
// Sin terminal interactiva (p. ej. cuando lo corre Claude), la confirmación es un código: el
// primer paso imprime el plan y su código, y se publica con  npm run publicar -- --confirmar=CÓDIGO
// (sin volver a compilar, así se sube exactamente el zip que se mostró).
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join, relative, resolve } from 'node:path';
import { createInterface } from 'node:readline/promises';
import { fileURLToPath } from 'node:url';

const raiz = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const carpetaPlugin = join(raiz, 'wordpress', 'gaia-studio-oficina');
const zipLocal = join(raiz, 'wordpress', 'gaia-studio-oficina.zip');
// En las pruebas con GAIA_SSH_SIMULAR se puede usar otra configuración (GAIA_PUBLICAR_CONFIG).
const rutaConfig = process.env.GAIA_SSH_SIMULAR && process.env.GAIA_PUBLICAR_CONFIG ? resolve(process.env.GAIA_PUBLICAR_CONFIG) : join(raiz, 'publicar.config.json');
const SLUG = 'gaia-studio-oficina';
const args = process.argv.slice(2);
// «--demo»: publica en demo.gaiastudio.com.co (config.demo). Sus respaldos van en otra carpeta: un
// respaldo de la demo nunca se puede restaurar en el sitio real (ni al revés).
const DEMO = args.includes('--demo');
const RESPALDOS = DEMO ? 'respaldos-gaia-demo' : 'respaldos-gaia'; // en el home del usuario SSH, fuera de public_html

const modo = args.includes('--probar') ? 'probar' : args.includes('--respaldos') ? 'respaldos' : args.includes('--restaurar') ? 'restaurar' : 'publicar';
const confirmar = (args.find((a) => a.startsWith('--confirmar=')) ?? '').split('=')[1] ?? '';

const fallar = (msg) => {
  console.error(`\n✖ ${msg}`);
  process.exit(1);
};
const paso = (msg) => console.log(`\n▸ ${msg}`);

// --- configuración ---
if (!existsSync(rutaConfig)) {
  fallar(`Falta ${relative(raiz, rutaConfig)}. Copia publicar.config.ejemplo.json con ese nombre y pon el host, el puerto y el usuario SSH de Hostinger.`);
}
let config;
try {
  config = JSON.parse(readFileSync(rutaConfig, 'utf8'));
} catch {
  fallar('publicar.config.json no es un JSON válido.');
}
const host = String(config.host ?? '');
const puerto = Number(config.puerto ?? 65002);
const usuario = String(config.usuario ?? '');
const llave = String(config.llave ?? '~/.ssh/gaia_hostinger').replace(/^~(?=[\\/])/, homedir());
if (DEMO && !(config.demo && config.demo.rutaWordpress && config.demo.sitio)) fallar('Falta «demo» (rutaWordpress y sitio) en publicar.config.json.');
const rutaWp = String((DEMO ? config.demo.rutaWordpress : config.rutaWordpress) ?? 'domains/gaiastudio.com.co/public_html').replace(/\/+$/, '');
const sitio = String((DEMO ? config.demo.sitio : config.sitio) ?? 'https://gaiastudio.com.co').replace(/\/+$/, '');
const conservar = Math.max(3, Math.min(50, Number(config.respaldosAConservar ?? 10)));
// Todo lo que va a la línea de SSH se valida: nada de espacios, comillas ni «..».
if (!/^[A-Za-z0-9.-]{3,253}$/.test(host)) fallar('El host de publicar.config.json no es válido.');
if (!Number.isInteger(puerto) || puerto < 1 || puerto > 65535) fallar('El puerto de publicar.config.json no es válido.');
if (!/^[A-Za-z0-9._-]{1,64}$/.test(usuario)) fallar('El usuario de publicar.config.json no es válido.');
if (!/^[A-Za-z0-9._/-]+$/.test(rutaWp) || rutaWp.split('/').includes('..') || rutaWp.startsWith('/')) {
  fallar('rutaWordpress debe ser relativa al home del usuario SSH (p. ej. domains/gaiastudio.com.co/public_html).');
}
// Solo para probar este script sin servidor: ejecuta los comandos «remotos» con bash en una carpeta local.
const simular = process.env.GAIA_SSH_SIMULAR ? resolve(process.env.GAIA_SSH_SIMULAR) : '';
if (!/^https:\/\/[A-Za-z0-9.-]+$/.test(sitio) && !(simular && /^http:\/\/127\.0\.0\.1:\d+$/.test(sitio))) {
  fallar('sitio debe ser https://dominio (sin rutas).');
}
if (!simular && !existsSync(llave)) fallar(`No encuentro la llave SSH en ${llave}.`);

const plugins = `${rutaWp}/wp-content/plugins`;
const destino = `${plugins}/${SLUG}`;
const destinoSsh = `${usuario}@${host}`;
const opcionesSsh = ['-i', llave, '-o', 'BatchMode=yes', '-o', 'IdentitiesOnly=yes', '-o', 'StrictHostKeyChecking=accept-new', '-o', 'ConnectTimeout=20'];

/** Comillas seguras para el shell remoto. */
const q = (s) => `'${String(s).replace(/'/g, `'\\''`)}'`;

/** Ejecuta un comando en el servidor (sin shell local: los argumentos van tal cual). */
function ssh(comando, { mostrar = false } = {}) {
  const [programa, argumentos, cwd] = simular
    ? ['bash', ['-c', comando], simular]
    : ['ssh', [...opcionesSsh, '-p', String(puerto), destinoSsh, comando], undefined];
  const r = spawnSync(programa, argumentos, {
    cwd,
    encoding: 'utf8',
    stdio: mostrar ? ['ignore', 'inherit', 'inherit'] : ['ignore', 'pipe', 'pipe'],
    maxBuffer: 64 * 1024 * 1024,
  });
  if (r.error) fallar(`No se pudo ejecutar ssh: ${r.error.message}`);
  return { ok: r.status === 0, salida: (r.stdout ?? '').trim(), error: (r.stderr ?? '').trim() };
}

/** Sube un archivo con scp. */
function scp(local, remoto) {
  if (simular) {
    const r = spawnSync('cp', [local, join(simular, remoto)], { encoding: 'utf8' });
    return r.status === 0 ? { ok: true } : { ok: false, error: r.stderr };
  }
  const r = spawnSync('scp', [...opcionesSsh, '-P', String(puerto), '-q', local, `${destinoSsh}:${remoto}`], { encoding: 'utf8' });
  return r.status === 0 ? { ok: true } : { ok: false, error: (r.stderr ?? r.error?.message ?? '').trim() };
}

// … (sigue: plan de cambios, código de confirmación, respaldo, subida, purga de caché, verificación y restauración automática)
