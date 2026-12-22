import type { LLMSettings, ParseResult, ResourceType, TimetableConfig } from './types';
import {
  buildParseSuccessFromStructured,
  parseDisruptionMessage,
} from './parser';
import { getResourceType, getSlotRangeLabel } from './scheduler';

interface RawLLMExtraction {
  entities?: unknown;
  from?: unknown;
  to?: unknown;
  note?: unknown;
}

function normalizeEntityName(
  raw: string,
  config: TimetableConfig,
): { name: string; type: ResourceType } | null {
  const cleaned = raw
    .trim()
    .replace(/\b(?:sir|madam|ma'am|mam|prof\.?|dr\.?|room|rm)\b/gi, '')
    .replace(/\s+/g, ' ')
    .trim();

  // Exact match
  const directType = getResourceType(cleaned, config);
  if (directType) return { name: cleaned, type: directType };

  // Case-insensitive match against teachers
  const teacherMatch = config.teachers.find(
    (t) => t.toLowerCase() === cleaned.toLowerCase(),
  );
  if (teacherMatch) return { name: teacherMatch, type: 'teacher' };

  // Case-insensitive match against rooms (with compact fallback e.g. "lab2")
  const compact = cleaned.toLowerCase().replace(/\s+/g, '');
  const roomKey = Object.keys(config.rooms).find(
    (r) =>
      r.toLowerCase() === cleaned.toLowerCase() ||
      r.toLowerCase().replace(/\s+/g, '') === compact,
  );
  if (roomKey) return { name: roomKey, type: 'room' };

  return null;
}

function extractJsonObject(text: string): RawLLMExtraction | null {
  const trimmed = text.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1].trim() : trimmed;
  const start = candidate.indexOf('{');
  const end = candidate.lastIndexOf('}');
  if (start === -1 || end === -1 || end <= start) return null;

  try {
    return JSON.parse(candidate.slice(start, end + 1)) as RawLLMExtraction;
  } catch {
    return null;
  }
}

export async function parseWithOptionalLLM(
  message: string,
  config: TimetableConfig,
  settings: LLMSettings,
): Promise<ParseResult> {
  if (!settings.enabled || !settings.apiKey.trim()) {
    return parseDisruptionMessage(message, config);
  }

  const baseUrl = settings.baseUrl.trim().replace(/\/$/, '') || 'https://api.openai.com/v1';
  const model = settings.model.trim() || 'gpt-4o-mini';

  const validSlots = config.slots.map((s) => `${s.id} (${s.label})`).join(', ');
  const validTeachers = config.teachers.join(', ');
  const validRooms = Object.keys(config.rooms).join(', ');

  const systemPrompt = [
    'You extract structured disruption JSON for a college timetable.',
    `Valid teachers: ${validTeachers}.`,
    `Valid rooms: ${validRooms}.`,
    `Valid slot start hours: ${validSlots}.`,
    'Rules:',
    '- "after 11" or "post 11" => from: 11, to: 12.',
    '- "today" or "all day" => from: 10, to: 12.',
    '- "till 12" => from: 10, to: 11.',
    '- "from 11 to 12" or "at 11" => from: 11, to: 11.',
    '- If time is missing or ambiguous, return from: null, to: null.',
    '- If entity is unknown, return entities: [].',
    '- NEVER invent teachers or rooms not listed above.',
    'Reply ONLY with JSON: {"entities": string[], "from": number|null, "to": number|null, "note": string}.',
  ].join('\n');

  try {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 8000);

    const response = await fetch(`${baseUrl}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${settings.apiKey.trim()}`,
      },
      body: JSON.stringify({
        model,
        temperature: 0,
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: message },
        ],
      }),
      signal: controller.signal,
    });

    window.clearTimeout(timer);

    if (!response.ok) {
      return parseDisruptionMessage(
        message,
        config,
        `LLM request returned HTTP ${response.status}; used rule-based parser.`,
      );
    }

    const payload = (await response.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const content = payload.choices?.[0]?.message?.content;
    if (!content) {
      return parseDisruptionMessage(
        message,
        config,
        'LLM returned empty response; used rule-based parser.',
      );
    }

    const extracted = extractJsonObject(content);
    if (!extracted || !Array.isArray(extracted.entities)) {
      return parseDisruptionMessage(
        message,
        config,
        'LLM output was not valid JSON; used rule-based parser.',
      );
    }

    // Strict validation: every entity must exist in config
    const validatedEntities: Array<{ name: string; type: ResourceType }> = [];
    for (const item of extracted.entities) {
      if (typeof item !== 'string') {
        return parseDisruptionMessage(
          message,
          config,
          'LLM entity validation failed; used rule-based parser.',
        );
      }
      const match = normalizeEntityName(item, config);
      if (!match) {
        return parseDisruptionMessage(
          message,
          config,
          `LLM returned unknown entity "${item}"; used rule-based parser.`,
        );
      }
      if (!validatedEntities.some((e) => e.name === match.name)) {
        validatedEntities.push(match);
      }
    }

    const validSlotIds = config.slots.map((s) => s.id);
    const fromVal = extracted.from;
    const toVal = extracted.to;

    // If LLM reports missing entity or missing time, let deterministic rules ask a clear clarifying question
    if (
      validatedEntities.length === 0 ||
      typeof fromVal !== 'number' ||
      typeof toVal !== 'number'
    ) {
      return parseDisruptionMessage(message, config);
    }

    if (
      !validSlotIds.includes(fromVal) ||
      !validSlotIds.includes(toVal) ||
      fromVal > toVal
    ) {
      return parseDisruptionMessage(
        message,
        config,
        'LLM returned out-of-range time slots; used rule-based parser.',
      );
    }

    const note =
      typeof extracted.note === 'string' && extracted.note.trim()
        ? extracted.note.trim()
        : `Parsed via LLM as unavailable for ${getSlotRangeLabel(
            fromVal,
            toVal,
            config,
          )}.`;

    return buildParseSuccessFromStructured(
      validatedEntities,
      fromVal,
      toVal,
      note,
      config,
      'llm',
    );
  } catch {
    return parseDisruptionMessage(
      message,
      config,
      'Could not reach LLM endpoint; used rule-based parser.',
    );
  }
}
