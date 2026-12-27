/**
 * Entrada del revisor: lee por stdin la lista de ofertas a revisar (JSON) y escribe
 * el resultado por stdout. No tiene credenciales ni acceso a la base de datos.
 */
import { runChecks, type CheckTarget } from '../../src/lib/priceCheck';

let input = '';
for await (const chunk of process.stdin) input += chunk;
const targets = JSON.parse(input || '[]') as CheckTarget[];
process.stdout.write(JSON.stringify(await runChecks(targets)) + '\n');
