// Puente SOLO para desarrollo: responde como la API de Supabase, pero sobre la base local.
// Uso: node scripts/catalogo/servir-local.mjs [puerto] [contenedor]
//      La base necesita los papeles anon, authenticated y service_role antes de plp.sql.
//      CATALOGO_URL=http://127.0.0.1:54399 npm run dev
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';

const [port = '54399', container = 'catalogo-fase0'] = process.argv.slice(2);
const TIPOS = {
  p_tienda: 'text', p_categoria: 'text', p_ciudad: 'text', p_tiendas: 'text[]', p_marcas: 'text[]', p_min: 'numeric', p_max: 'numeric',
  p_descuento: 'boolean', p_orden: 'text', p_pagina: 'int', p_por_pagina: 'int', p_vivo: 'jsonb',
};
const literal = (value) => `'${String(value).replace(/\0/g, '').replace(/'/g, "''")}'`;
const sqlValue = (value, type) => {
  if (value == null) return 'null';
  if (type === 'text[]') return value.length ? `array[${value.map(literal).join(',')}]` : "'{}'";
  return literal(type === 'jsonb' ? JSON.stringify(value) : value);
};

createServer((req, res) => {
  const reply = (status, body) => res.writeHead(status, { 'Content-Type': 'application/json' }).end(body);
  const funcion = req.url.match(/^\/rest\/v1\/rpc\/(catalogo_plp|catalogo_tienda|catalogo_sitemap)$/)?.[1];
  if (req.method !== 'POST' || !funcion) return reply(404, '{"message":"Solo existen catalogo_plp, catalogo_tienda y catalogo_sitemap"}');
  const chunks = [];
  req.on('data', (chunk) => chunks.push(chunk));
  req.on('end', () => {
    let args;
    try {
      args = Object.entries(JSON.parse(Buffer.concat(chunks).toString('utf8')))
        .map(([key, value]) => {
          if (!TIPOS[key]) throw new Error(`Parámetro desconocido: ${key}`);
          return `${key} => ${sqlValue(value, TIPOS[key])}::${TIPOS[key]}`;
        });
    } catch (err) {
      return reply(400, JSON.stringify({ message: err.message }));
    }
    const psql = spawn('docker', ['exec', '-i', container, 'psql', '-U', 'postgres', '-XqAt', '-v', 'ON_ERROR_STOP=1']);
    const out = [];
    let error = '';
    psql.stdout.on('data', (chunk) => out.push(chunk));
    psql.stderr.on('data', (chunk) => { error += chunk; });
    psql.on('close', (code) => (code === 0 ? reply(200, Buffer.concat(out)) : reply(500, JSON.stringify({ message: error.trim() }))));
    // Con el papel de un visitante y su límite de tiempo, como en Supabase.
    psql.stdin.end(`set role anon; set statement_timeout = '3s'; select public.${funcion}(${args.join(', ')});\n`);
  });
}).listen(Number(port), '127.0.0.1', () => console.log(`Catálogo local en http://127.0.0.1:${port}`));
