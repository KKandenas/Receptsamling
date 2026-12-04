// Supabase Edge Function: categorize-ingredients
//
// Tar en lista med råa, ospecificerade ingrediensnamn (ofta med skräp kvar
// efter receptimport, t.ex. "äggula- [x]" eller "svartpeppar (finmald)") och
// ber Gemini föreslå ett rensat namn och en kategori för var och en. Håller
// GEMINI_API_KEY hemlig server-side — den får aldrig skeppas i index.html.
//
// Deploy: supabase functions deploy categorize-ingredients
// Kräver att GEMINI_API_KEY redan är satt som secret på projektet
// (samma secret som parse-recipe-image använder).

const GEMINI_API_KEY = Deno.env.get('GEMINI_API_KEY');
// Vanliga (icke-Lite) Flash-modellen har visat sig ibland ta hela 45s och
// bara trigga vår egen timeout — att falla tillbaka till den gör alltså
// väntetiden värre, inte bättre. Håller oss till Lite-modellen men med
// kortare per-försök-timeout, så ett överbelastat 503 (som kommer snabbt)
// inte riskerar att maskeras av en lång väntan.
const MODEL = 'gemini-flash-lite-latest';
const MAX_ATTEMPTS = 2;
const ATTEMPT_TIMEOUT_MS = 20000;

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const RESULT_SCHEMA = {
  type: 'OBJECT',
  properties: {
    results: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: {
          original: { type: 'STRING' },
          cleaned_name: { type: 'STRING' },
          category: { type: 'STRING', nullable: true },
        },
        required: ['original', 'cleaned_name'],
      },
    },
  },
  required: ['results'],
};

function buildPrompt(categories: string[]): string {
  return `Du får en lista med råa ingrediensnamn från en receptsamling. Namnen har ibland skräp kvar efter automatisk import: parenteser, hakparenteser, kvarglömda kryssruteartefakter som "- [x]" eller "[ ]", extra bindestreck, stavfel eller konstig formatering. Mängdangivelser (t.ex. "2 dl") är redan borttagna separat — fokusera bara på själva ingrediensnamnet.

För varje ingrediens i listan:
1. Ge ett rensat, naturligt ingrediensnamn på svenska utan skräptecken (t.ex. "äggula- [x]" -> "äggula", "svartpeppar (finmald)" -> "svartpeppar"). Behåll meningsfulla preciseringar (t.ex. "gul lök" är inte skräp), men ta bort sånt som bara är importbrus.
2. Föreslå EXAKT en av dessa kategorier (skriv exakt som den står, inklusive versaler/specialtecken): ${categories.join(', ')}. Om du är osäker eller ingen passar bra, sätt category till null — gissa inte.

Returnera en post per ingrediens i exakt samma ordning som de gavs, med "original" satt till precis den ursprungliga texten du fick (oförändrad, så den går att matcha tillbaka mot indata).`;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }
  console.log('categorize-ingredients: request received');
  try {
    if (!GEMINI_API_KEY) throw new Error('GEMINI_API_KEY är inte konfigurerad på servern');
    const { ingredients, categories } = await req.json();
    if (!Array.isArray(ingredients) || !ingredients.length) throw new Error('Ingen ingredienslista skickades med');
    if (!Array.isArray(categories) || !categories.length) throw new Error('Ingen kategorilista skickades med');
    console.log(`categorize-ingredients: ${ingredients.length} ingredienser, ${categories.length} kategorier, anropar Gemini…`);

    let geminiRes;
    let lastErrText = '';
    let bodyConsumed = false;
    for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), ATTEMPT_TIMEOUT_MS);
      try {
        geminiRes = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent?key=${GEMINI_API_KEY}`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            signal: controller.signal,
            body: JSON.stringify({
              contents: [{
                parts: [
                  { text: buildPrompt(categories) },
                  { text: 'Ingredienser:\n' + ingredients.map((name: string, idx: number) => `${idx + 1}. ${name}`).join('\n') },
                ],
              }],
              generationConfig: {
                responseMimeType: 'application/json',
                responseSchema: RESULT_SCHEMA,
              },
            }),
          }
        );
      } catch (fetchErr) {
        if (fetchErr instanceof Error && fetchErr.name === 'AbortError') {
          throw new Error(`Gemini svarade inte inom ${ATTEMPT_TIMEOUT_MS / 1000} sekunder (timeout)`);
        }
        throw fetchErr;
      } finally {
        clearTimeout(timeout);
      }
      bodyConsumed = false;
      console.log(`categorize-ingredients: svar från Gemini (försök ${attempt}/${MAX_ATTEMPTS}), status ${geminiRes.status}`);

      if (geminiRes.ok) break;
      // 503 (överbelastad) och 429 (rate limit) är ofta tillfälliga — vänta kort och försök igen.
      if ((geminiRes.status === 503 || geminiRes.status === 429) && attempt < MAX_ATTEMPTS) {
        lastErrText = await geminiRes.text();
        bodyConsumed = true;
        console.log(`categorize-ingredients: Gemini svarade ${geminiRes.status}, försöker igen om 1.5s…`);
        await new Promise(resolve => setTimeout(resolve, 1500));
        continue;
      }
      break;
    }

    if (!geminiRes || !geminiRes.ok) {
      const errText = bodyConsumed ? lastErrText : (geminiRes ? await geminiRes.text() : lastErrText);
      const status = geminiRes ? geminiRes.status : 'okänd';
      throw new Error(`Gemini svarade med fel (${status}): ${errText.slice(0, 300)}`);
    }

    const data = await geminiRes.json();
    const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!text) throw new Error('Fick inget tolkningsbart svar från Gemini');

    const parsed = JSON.parse(text);
    console.log('categorize-ingredients: klar, skickar tillbaka förslag');
    return new Response(JSON.stringify(parsed), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (e) {
    console.log('categorize-ingredients: fel —', e instanceof Error ? e.message : String(e));
    return new Response(
      JSON.stringify({ error: e instanceof Error ? e.message : String(e) }),
      { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
