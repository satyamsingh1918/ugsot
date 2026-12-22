import { GoogleGenAI } from '@google/genai';

let cachedClient: GoogleGenAI | null = null;

function getAiClient(): GoogleGenAI | null {
  const key = process.env.GEMINI_API_KEY?.trim();
  if (!key || key === 'MY_GEMINI_API_KEY') return null;
  if (!cachedClient) {
    cachedClient = new GoogleGenAI({
      apiKey: key,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });
  }
  return cachedClient;
}

export function isGeminiConfigured(): boolean {
  const key = process.env.GEMINI_API_KEY?.trim();
  return Boolean(key && key !== 'MY_GEMINI_API_KEY');
}

export async function runUgSotAssistant(params: {
  prompt: string;
  history?: { role: 'user' | 'assistant'; text: string }[];
  systemContext: string;
}): Promise<{ text: string; model: string }> {
  const ai = getAiClient();
  if (!ai) {
    const err = new Error('GEMINI_API_KEY is not configured on the server.');
    (err as Error & { code?: string }).code = 'GEMINI_KEY_MISSING';
    throw err;
  }

  const systemInstruction = [
    'You are the academic and campus assistant for UgSOT (upGrad School of Technology), a B.E. CSE (AI & ML) college with two campuses: Tumkur (inside SSIT, 300 students) and Pune (inside DY Patil University, 150 students). Orientation started 5 September 2026.',
    'Answer concisely, accurately, and practically using markdown bullet lists and short code blocks when helpful.',
    'Ground personal student answers strictly in the live student context provided below. Do not fabricate grades, dates, or records outside the context.',
    params.systemContext,
  ].join('\n\n');

  const inputBlocks =
    params.history && params.history.length > 0
      ? [
          ...params.history.slice(-8).map((turn) => ({
            type: turn.role === 'user' ? ('user_input' as const) : ('model_output' as const),
            content: [{ type: 'text' as const, text: turn.text }],
          })),
          { type: 'user_input' as const, content: [{ type: 'text' as const, text: params.prompt }] },
        ]
      : params.prompt;

  const interaction = await ai.interactions.create({
    model: 'gemini-helium',
    input: inputBlocks,
    system_instruction: systemInstruction,
    generation_config: { thinking_level: 'low' },
    store: false,
  });

  return {
    text: interaction.output_text?.trim() || 'I could not generate a response for that prompt. Please try rephrasing.',
    model: 'gemini-helium',
  };
}
