import type { APIRoute } from 'astro';
import { checkRateLimit, rateLimitResponse } from '../../lib/rateLimit';
import recetasData from '../../data/recetas.json';

export interface AssistantIngredient {
  nombre: string;
  cantidad: number;
  formato: 'unidades' | 'gramos' | 'mililitros';
  notas?: string;
}

export interface AssistantResponse {
  receta: string;
  descripcion: string;
  porciones: number;
  ingredientes: AssistantIngredient[];
  consejo?: string;
  origen: 'gemini' | 'catalogo_inteligente';
}

interface RecipeTemplate {
  keywords: string[];
  receta: string;
  descripcion: string;
  basePorciones: number;
  consejo: string;
  ingredientes: Array<{
    nombre: string;
    cantidadBase: number;
    formato: 'unidades' | 'gramos' | 'mililitros';
    notas?: string;
  }>;
}

const RECIPE_CATALOG: RecipeTemplate[] = recetasData as RecipeTemplate[];

function extractPersonasFromPrompt(prompt: string, fallbackPersonas = 2): number {
  const match = prompt.match(/(?:para|de|somos)?\s*(\d+)\s*(?:personas?|comensales?|amigos?|invitados?|pax)/i);
  if (match && match[1]) {
    const parsed = parseInt(match[1], 10);
    if (!isNaN(parsed) && parsed >= 1 && parsed <= 30) {
      return parsed;
    }
  }
  return Math.max(1, Math.min(20, fallbackPersonas));
}

function normalizeStr(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}

function resolveWithLocalEngine(prompt: string, personas: number): AssistantResponse {
  const normPrompt = normalizeStr(prompt);

  // Buscar coincidencia en el catálogo
  let matchedTemplate: RecipeTemplate | null = null;
  let maxMatchedScore = 0;

  for (const template of RECIPE_CATALOG) {
    for (const kw of template.keywords) {
      const normKw = normalizeStr(kw);
      if (normPrompt.includes(normKw)) {
        const score = normKw.length;
        if (score > maxMatchedScore) {
          maxMatchedScore = score;
          matchedTemplate = template;
        }
      }
    }
  }

  if (matchedTemplate) {
    const multiplier = personas / matchedTemplate.basePorciones;
    const scaledIngredients: AssistantIngredient[] = matchedTemplate.ingredientes.map((ing) => {
      let scaledQty: number;
      if (ing.formato === 'unidades') {
        scaledQty = Math.max(1, Math.round(ing.cantidadBase * multiplier));
      } else if (ing.formato === 'gramos') {
        scaledQty = Math.round((ing.cantidadBase * multiplier) / 25) * 25; // redondear a múltiplos de 25g
      } else {
        scaledQty = Math.round((ing.cantidadBase * multiplier) / 50) * 50; // redondear a múltiplos de 50ml
      }
      return {
        nombre: ing.nombre,
        cantidad: scaledQty,
        formato: ing.formato,
        notas: ing.notas,
      };
    });

    return {
      receta: `${matchedTemplate.receta} (para ${personas} personas)`,
      descripcion: matchedTemplate.descripcion,
      porciones: personas,
      ingredientes: scaledIngredients,
      consejo: matchedTemplate.consejo,
      origen: 'catalogo_inteligente',
    };
  }

  // Si no hace match directo, extraer términos clave del prompt
  const words = prompt
    .replace(/[.,/#!$%^&*;:{}=\-_`~()]/g, ' ')
    .split(/\s+/)
    .map((w) => w.trim())
    .filter((w) => w.length >= 3 && !['quiero', 'hacer', 'para', 'personas', 'lista', 'con', 'los', 'las', 'que', 'una', 'uno', 'unos', 'unas', 'precios', 'mejores', 'favor', 'como'].includes(w.toLowerCase()));

  const fallbackItems: AssistantIngredient[] = words.slice(0, 6).map((word) => ({
    nombre: word.charAt(0).toUpperCase() + word.slice(1).toLowerCase(),
    cantidad: Math.max(1, Math.round(personas * 1)),
    formato: 'unidades',
  }));

  if (fallbackItems.length === 0) {
    fallbackItems.push({ nombre: 'Arroz blanco', cantidad: 500, formato: 'gramos' });
    fallbackItems.push({ nombre: 'Huevos AA', cantidad: Math.max(2, personas * 2), formato: 'unidades' });
  }

  return {
    receta: `Receta Personalizada (${prompt.slice(0, 35)}…)`,
    descripcion: `Ingredientes recomendados para tu preparación pensada para ${personas} personas.`,
    porciones: personas,
    ingredientes: fallbackItems,
    consejo: 'Compara entre las tiendas ganadoras para ver en cuál supermercado sale más barata tu preparación.',
    origen: 'catalogo_inteligente',
  };
}

async function resolveWithGemini(prompt: string, personas: number): Promise<AssistantResponse | null> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return null;

  const systemInstruction = `Actúa como un experto chef y asesor de compras en supermercados colombianos (Éxito, Jumbo, Carulla, D1, Olímpica, etc.).
El usuario te pedirá una comida, receta o necesidad de mercado.
Debes generar la lista exacta de ingredientes para comprar en el supermercado en Colombia, con cantidades realistas para ${personas} personas y unidades estándar ("gramos", "mililitros", "unidades").
Debes responder ÚNICAMENTE con un objeto JSON válido, sin bloques de código markdown (\`\`\`json) ni texto adicional.
Estructura requerida:
{
  "receta": "Nombre atractivo de la receta o plato",
  "descripcion": "Breve descripción apetitosa de la preparación",
  "porciones": ${personas},
  "ingredientes": [
    {
      "nombre": "Nombre del producto en supermercado colombiano (ej. Carne molida de res, Pasta espagueti, Salsa de tomate, Cebolla cabezona)",
      "cantidad": 500,
      "formato": "gramos" | "mililitros" | "unidades",
      "notas": "opcional, ej. 'Para la salsa'"
    }
  ],
  "consejo": "Consejo práctico de ahorro o de cocina colombiana para esta preparación"
}`;

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 9000);

    const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${apiKey}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({
        contents: [
          {
            role: 'user',
            parts: [
              { text: `${systemInstruction}\n\nSolicitud del usuario: "${prompt}". Número de personas: ${personas}.` }
            ]
          }
        ],
        generationConfig: {
          temperature: 0.2,
          maxOutputTokens: 900,
        }
      })
    });
    clearTimeout(timer);

    if (!res.ok) {
      console.warn('Gemini API returned status:', res.status);
      return null;
    }

    const data = await res.json();
    const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!rawText) return null;

    // Limpiar markdown si Gemini devuelve ```json ... ```
    const cleaned = rawText
      .replace(/^```(?:json)?\s*/i, '')
      .replace(/\s*```$/i, '')
      .trim();

    const parsed = JSON.parse(cleaned);
    if (!parsed.receta || !Array.isArray(parsed.ingredientes) || parsed.ingredientes.length === 0) {
      return null;
    }

    const cleanIngredients: AssistantIngredient[] = parsed.ingredientes.slice(0, 12).map((ing: any) => {
      let fmt: 'unidades' | 'gramos' | 'mililitros' = 'unidades';
      const rawFmt = String(ing.formato || '').toLowerCase();
      if (rawFmt.includes('g') || rawFmt.includes('gram')) fmt = 'gramos';
      else if (rawFmt.includes('ml') || rawFmt.includes('mili') || rawFmt.includes('litr')) fmt = 'mililitros';

      const qty = typeof ing.cantidad === 'number' && ing.cantidad > 0 ? ing.cantidad : 1;
      return {
        nombre: String(ing.nombre || '').trim(),
        cantidad: qty,
        formato: fmt,
        notas: ing.notas ? String(ing.notas).trim() : undefined,
      };
    });

    return {
      receta: String(parsed.receta).trim(),
      descripcion: String(parsed.descripcion || '').trim(),
      porciones: Number(parsed.porciones) || personas,
      ingredientes: cleanIngredients,
      consejo: parsed.consejo ? String(parsed.consejo).trim() : undefined,
      origen: 'gemini',
    };
  } catch (err) {
    console.warn('Gemini request failed or timed out:', err);
    return null;
  }
}

export const POST: APIRoute = async ({ request }) => {
  // Rate limiting: máximo 15 consultas por minuto por IP
  const limit = checkRateLimit(request, {
    prefix: 'api-asistente',
    windowMs: 60_000,
    max: 15,
  });
  if (!limit.allowed) {
    return rateLimitResponse(limit);
  }

  try {
    const contentLength = request.headers.get('content-length');
    if (contentLength && parseInt(contentLength, 10) > 50_000) {
      return new Response(
        JSON.stringify({ detail: 'La solicitud excede el tamaño máximo permitido' }),
        { status: 413, headers: { 'Content-Type': 'application/json' } }
      );
    }

    const body = await request.json();
    const prompt = (body.prompt || '').trim();

    if (prompt.length < 2) {
      return new Response(
        JSON.stringify({ detail: 'Por favor escribe qué comida o receta deseas preparar.' }),
        { status: 422, headers: { 'Content-Type': 'application/json' } }
      );
    }

    if (prompt.length > 500) {
      return new Response(
        JSON.stringify({ detail: 'La consulta es demasiado larga (máximo 500 caracteres).' }),
        { status: 422, headers: { 'Content-Type': 'application/json' } }
      );
    }

    const fallbackPersonas = typeof body.personas === 'number' && body.personas >= 1 && body.personas <= 20
      ? body.personas
      : 2;

    const personas = extractPersonasFromPrompt(prompt, fallbackPersonas);

    // Intentar primero con IA generativa (Gemini)
    let result = await resolveWithGemini(prompt, personas);

    // Si Gemini no está configurado o falla, usar catálogo inteligente local
    if (!result) {
      result = resolveWithLocalEngine(prompt, personas);
    }

    return new Response(JSON.stringify(result), {
      status: 200,
      headers: {
        'Content-Type': 'application/json',
        'Cache-Control': 'no-store',
      },
    });
  } catch (err: any) {
    console.error('Error en /api/asistente:', err);
    return new Response(
      JSON.stringify({ detail: 'Error interno al procesar tu solicitud con el asistente.' }),
      { status: 500, headers: { 'Content-Type': 'application/json' } }
    );
  }
};
