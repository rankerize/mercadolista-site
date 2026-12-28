// Envío de correos con la API de Resend (sin SDK, solo fetch).
// Variables: RESEND_API_KEY (obligatoria), RESEND_FROM (opcional: otro remitente de un dominio verificado),
// PUBLIC_SITE_URL (base para los enlaces de los correos).

export interface CorreoSaliente {
  to: string;
  subject: string;
  html: string;
  text: string;
  headers?: Record<string, string>;
}

/** Correos que Resend acepta por petición. */
export const MAX_POR_LOTE = 100;

export function siteUrl(): string {
  return (process.env.PUBLIC_SITE_URL || 'https://mercadolista.com').replace(/\/$/, '');
}

async function llamarResend(ruta: string, cuerpo: unknown): Promise<void> {
  const key = process.env.RESEND_API_KEY;
  if (!key) throw new Error('Falta RESEND_API_KEY en el entorno');
  const res = await fetch(`https://api.resend.com/${ruta}`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(cuerpo),
    signal: AbortSignal.timeout(20_000),
  });
  if (!res.ok) throw new Error(`Resend respondió ${res.status}: ${await res.text()}`);
}

function preparar(correo: CorreoSaliente) {
  // El plan gratis de Resend ya tiene sus tres dominios ocupados; mercadolista.com no está verificado.
  const from = process.env.RESEND_FROM || 'Mercado Lista <alertas@grovi-studio.com>';
  return { from, ...correo, to: [correo.to] };
}

export function enviarCorreo(correo: CorreoSaliente): Promise<void> {
  return llamarResend('emails', preparar(correo));
}

/** Hasta MAX_POR_LOTE correos en una sola petición; si falla, no sale ninguno. */
export function enviarLote(correos: CorreoSaliente[]): Promise<void> {
  return llamarResend('emails/batch', correos.map(preparar));
}
