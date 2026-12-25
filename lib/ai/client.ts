import { GoogleGenAI } from '@google/genai';
import type { ZodType } from 'zod';
import {
  AddQuestionsSchema,
  DiagramReplySchema,
  GenerateAssignmentSchema,
  RewriteReplySchema,
  StructureReplySchema,
  type AddQuestionsReply,
  type DiagramReply,
  type GenerateAssignmentReply,
  type RewriteReply,
  type StructureReply,
} from './schemas';
import {
  buildAddQuestionsPrompt,
  buildDiagramPrompt,
  buildGeneratePrompt,
  buildRewritePrompt,
  buildStructurePrompt,
} from './prompts';

export const DEFAULT_GEMINI_MODEL = 'gemini-3.8-flash';

export interface GeminiClientOptions {
  apiKey: string;
  model?: string;
  signal?: AbortSignal;
}

function extractJsonString(raw: string): string {
  const trimmed = raw.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenced && fenced[1]) return fenced[1].trim();
  const start = trimmed.indexOf('{');
  const end = trimmed.lastIndexOf('}');
  if (start !== -1 && end > start) return trimmed.slice(start, end + 1);
  return trimmed;
}

function mapGeminiError(err: unknown): Error {
  const msg = err instanceof Error ? err.message : String(err);
  if (/429|rate.?limit|quota/i.test(msg)) {
    return new Error('Gemini rate limit reached (429). Wait a moment and retry, or check your AI Studio quota.');
  }
  if (/401|403|api.?key|standard.?key|unauthorized/i.test(msg)) {
    return new Error(
      'Invalid or unsupported Gemini API key. Google requires an Authorization (auth) key from AI Studio (legacy Standard keys are rejected).'
    );
  }
  if (/abort/i.test(msg)) {
    return new Error('Request cancelled.');
  }
  return new Error(`Gemini request failed: ${msg}`);
}

/**
 * Calls the Gemini Interactions API (`ai.interactions.create`) with automatic JSON parsing,
 * Zod validation, and a single retry on malformed output.
 */
async function callGeminiJson<T>(
  prompt: string,
  schema: ZodType<T>,
  options: GeminiClientOptions
): Promise<T> {
  if (!options.apiKey.trim()) {
    throw new Error('Add your Gemini API key in Settings to use AI helpers.');
  }
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    throw new Error('Needs internet: AI helpers are unavailable offline.');
  }

  const ai = new GoogleGenAI({ apiKey: options.apiKey.trim() });
  const model = options.model || DEFAULT_GEMINI_MODEL;

  let lastError: unknown;
  for (let attempt = 0; attempt < 2; attempt += 1) {
    if (options.signal?.aborted) {
      throw new Error('Request cancelled.');
    }
    try {
      const interactionApi = (ai as unknown as {
        interactions?: {
          create: (req: { model: string; input: string }) => Promise<{ output_text?: string }>;
        };
      }).interactions;

      let textOutput = '';
      if (interactionApi?.create) {
        const res = await interactionApi.create({ model, input: prompt });
        textOutput = res.output_text ?? '';
      } else {
        // Fallback if SDK minor version exposes models.generateContent
        const res = await ai.models.generateContent({
          model,
          contents: prompt,
          config: { responseMimeType: 'application/json' },
        });
        textOutput = res.text ?? '';
      }

      const jsonStr = extractJsonString(textOutput);
      const parsed = JSON.parse(jsonStr) as unknown;
      return schema.parse(parsed);
    } catch (err) {
      lastError = err;
      const mapped = mapGeminiError(err);
      if (/rate limit|Invalid or unsupported|cancelled/i.test(mapped.message)) {
        throw mapped;
      }
    }
  }

  throw mapGeminiError(lastError);
}

/**
 * Dynamically lists available Gemini models from the user's API key.
 */
export async function listAvailableModels(apiKey: string): Promise<string[]> {
  if (!apiKey.trim()) return [DEFAULT_GEMINI_MODEL];
  try {
    const ai = new GoogleGenAI({ apiKey: apiKey.trim() });
    const pager = await ai.models.list();
    const names: string[] = [];
    for await (const m of pager) {
      if (m.name && /gemini/i.test(m.name)) {
        names.push(m.name.replace(/^models\//, ''));
      }
    }
    return names.length > 0 ? names : [DEFAULT_GEMINI_MODEL];
  } catch {
    return [DEFAULT_GEMINI_MODEL];
  }
}

/**
 * Action 1: Improve structure — returns line numbers and labels ONLY.
 * Rejects any reply with missing or repeated line numbers so user text is never altered.
 */
export async function aiImproveStructure(
  numberedLines: { line: number; text: string }[],
  options: GeminiClientOptions
): Promise<StructureReply> {
  const reply = await callGeminiJson(
    buildStructurePrompt(numberedLines),
    StructureReplySchema,
    options
  );
  const expected = new Set(numberedLines.map((l) => l.line));
  const returned = new Set(reply.labels.map((l) => l.line));
  if (reply.labels.length !== expected.size || returned.size !== expected.size) {
    throw new Error('AI returned mismatched line numbers; keeping your rule-based structure.');
  }
  for (const num of expected) {
    if (!returned.has(num)) {
      throw new Error('AI omitted a source line; keeping your rule-based structure.');
    }
  }
  return reply;
}

/** Action 2: Generate a full draft assignment */
export async function aiGenerateAssignment(
  params: {
    topic: string;
    subject: string;
    level: string;
    marks: number;
    types: string;
    language: string;
  },
  options: GeminiClientOptions
): Promise<GenerateAssignmentReply> {
  return callGeminiJson(buildGeneratePrompt(params), GenerateAssignmentSchema, options);
}

/** Action 3: Add questions to an existing section */
export async function aiAddQuestions(
  params: {
    sectionHeading: string;
    existingSummary: string;
    count: number;
    marksEach: number;
  },
  options: GeminiClientOptions
): Promise<AddQuestionsReply> {
  return callGeminiJson(buildAddQuestionsPrompt(params), AddQuestionsSchema, options);
}

/** Action 4: Rewrite selection (simplify, grammar, translate) */
export async function aiRewriteSelection(
  selectedText: string,
  instruction: 'simplify' | 'grammar' | 'translate-hi' | 'translate-mr',
  options: GeminiClientOptions
): Promise<RewriteReply> {
  return callGeminiJson(buildRewritePrompt(selectedText, instruction), RewriteReplySchema, options);
}

/** Action 5: Diagram from text (returns Mermaid) */
export async function aiDiagramFromText(
  description: string,
  options: GeminiClientOptions
): Promise<DiagramReply> {
  return callGeminiJson(buildDiagramPrompt(description), DiagramReplySchema, options);
}
