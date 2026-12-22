import type {
  Disruption,
  ParseResult,
  ResourceType,
  TimetableConfig,
} from './types';
import { formatRoomName, getSlotLabel, getSlotRangeLabel } from './scheduler';

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function normalizeText(raw: string): string {
  return raw
    // Map common Hindi & Marathi disruption words to English equivalents
    .replace(/आज|टुडे/g, ' today ')
    .replace(/नंतर|बाद|के\s*बाद|नंतरचा/g, ' after ')
    .replace(/पर्यंत|तक|के\s*पहले|आधी/g, ' till ')
    .replace(/लॅब|लैब/g, ' lab ')
    .replace(/खोली|कमरा|रूम/g, ' room ')
    .replace(/रजा|सुट्टी|छुट्टी|अनुपस्थित|गैरहाजिर|नाही/g, ' absent ')
    .replace(/पाटील|पाटिल/g, ' patil ')
    .replace(/कुलकर्णी/g, ' kulkarni ')
    .replace(/जोशी/g, ' joshi ')
    .replace(/देशमुख/g, ' deshmukh ')
    .replace(/से|पासून/g, ' from ')
    .replace(/ते|मध्ये|को/g, ' to ')
    .toLowerCase()
    .replace(/[’‘`]/g, "'")
    .replace(/\b(?:sir|madam|ma'am|mam|prof\.?|professor|dr\.?|mr\.?|mrs\.?|ms\.?|सर|मॅडम|मैडम)\b/g, ' ')
    .replace(/[.,;!?।]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Convert a spoken college hour (10, 11, 12, 1, 13) into an absolute 24-hour boundary.
 * Returns null if outside the supported day schedule (10 AM to 1 PM).
 */
function parseHourBoundary(token: string): number | null {
  const cleaned = token.toLowerCase().replace(/\s+/g, '');
  if (cleaned === 'noon' || cleaned === 'midday') return 12;

  const match = cleaned.match(/^(\d{1,2})(?::(\d{2}))?(am|pm)?$/);
  if (!match) return null;

  let hour = Number(match[1]);
  const minutes = match[2] ? Number(match[2]) : 0;
  const meridiem = match[3];

  if (minutes !== 0) {
    // Unsupported partial-hour times should trigger clarification rather than guessing
    return null;
  }

  if (meridiem === 'pm' && hour >= 1 && hour <= 11) {
    hour += 12;
  } else if (!meridiem && hour === 1) {
    hour = 13;
  }

  return hour;
}

function getScheduleBounds(config: TimetableConfig): {
  minSlot: number;
  maxSlot: number;
  endHour: number;
} {
  const ids = config.slots.map((s) => s.id).sort((a, b) => a - b);
  const minSlot = ids[0] ?? 10;
  const maxSlot = ids[ids.length - 1] ?? 12;
  return { minSlot, maxSlot, endHour: maxSlot + 1 };
}

function extractEntities(
  normalized: string,
  config: TimetableConfig,
): Array<{ name: string; type: ResourceType }> {
  const found: Array<{ name: string; type: ResourceType; index: number }> = [];
  const seen = new Set<string>();

  // Match teachers by exact word boundary
  for (const teacher of config.teachers) {
    const regex = new RegExp(`\\b${escapeRegExp(teacher.toLowerCase())}\\b`, 'i');
    const match = normalized.match(regex);
    if (match && match.index !== undefined && !seen.has(teacher)) {
      seen.add(teacher);
      found.push({ name: teacher, type: 'teacher', index: match.index });
    }
  }

  // Match rooms (supporting "Lab 2", "lab2", "Room 302", "rm 302", "302")
  for (const [roomId, meta] of Object.entries(config.rooms)) {
    const lowerId = roomId.toLowerCase();
    const patterns: RegExp[] = [];

    if (meta.isLab) {
      const compact = lowerId.replace(/\s+/g, '');
      const numMatch = lowerId.match(/(\d+)/);
      patterns.push(new RegExp(`\\b${escapeRegExp(lowerId)}\\b`, 'i'));
      patterns.push(new RegExp(`\\b${escapeRegExp(compact)}\\b`, 'i'));
      if (numMatch) {
        patterns.push(new RegExp(`\\blab\\s*${numMatch[1]}\\b`, 'i'));
      }
    } else {
      patterns.push(new RegExp(`\\b(?:room|rm|class\\s*room)\\s*${escapeRegExp(lowerId)}\\b`, 'i'));
      patterns.push(new RegExp(`\\b${escapeRegExp(lowerId)}\\b`, 'i'));
    }

    for (const regex of patterns) {
      const match = normalized.match(regex);
      if (match && match.index !== undefined && !seen.has(roomId)) {
        seen.add(roomId);
        found.push({ name: roomId, type: 'room', index: match.index });
        break;
      }
    }
  }

  found.sort((a, b) => a.index - b.index);
  return found.map(({ name, type }) => ({ name, type }));
}

interface TimeParseResult {
  status: 'ok';
  fromSlot: number;
  toSlot: number;
  timeNote: string;
}

interface TimeParseMissing {
  status: 'missing' | 'ambiguous' | 'out_of_range';
  reason: string;
}

function parseTimeWindow(
  normalized: string,
  config: TimetableConfig,
): TimeParseResult | TimeParseMissing {
  const { minSlot, maxSlot, endHour } = getScheduleBounds(config);
  const hourToken = `(?:\\d{1,2}(?::\\d{2})?\\s*(?:am|pm)?|noon|midday)`;

  // 1. Explicit range: "from 11 to 12", "between 10 and 12", "11 to 1", "11-12"
  const rangeRegex = new RegExp(
    `(?:\\b(?:from|between)\\s+)?(${hourToken})\\s*(?:to|and|-)\\s*(${hourToken})\\b`,
    'i',
  );
  const rangeMatch = normalized.match(rangeRegex);
  if (rangeMatch) {
    const startH = parseHourBoundary(rangeMatch[1]);
    const endH = parseHourBoundary(rangeMatch[2]);
    if (startH !== null && endH !== null) {
      // Allow "11-12" or "from 11 to 12" (hour range => slot startH to endH - 1)
      if (startH >= minSlot && endH <= endHour && startH < endH) {
        const fromSlot = startH;
        const toSlot = endH - 1;
        return {
          status: 'ok',
          fromSlot,
          toSlot,
          timeNote: `Interpreted "${rangeMatch[0].trim()}" as slot${
            fromSlot === toSlot ? '' : 's'
          } ${getSlotRangeLabel(fromSlot, toSlot, config)}.`,
        };
      }
      return {
        status: 'out_of_range',
        reason: `The time range "${rangeMatch[0].trim()}" is outside today’s timetable (${getSlotRangeLabel(
          minSlot,
          maxSlot,
          config,
        )}).`,
      };
    }
    return {
      status: 'ambiguous',
      reason: `I could not map "${rangeMatch[0].trim()}" to whole timetable slots (${getSlotRangeLabel(
        minSlot,
        maxSlot,
        config,
      )}).`,
    };
  }

  // 2. After / post / onwards: "after 11", "post 11", "from 11 onwards", "11 onwards", or Hindi/Marathi "11 after"
  const afterRegex = new RegExp(
    `\\b(?:after|post|starting|starting\\s+at|starting\\s+from|from)\\s+(${hourToken})(?:\\s+onwards?)?\\b|\\b(${hourToken})\\s+(?:onwards?|after)\\b`,
    'i',
  );
  const afterMatch = normalized.match(afterRegex);
  if (afterMatch) {
    const rawHour = (afterMatch[1] ?? afterMatch[2]).trim();
    const hour = parseHourBoundary(rawHour);
    if (hour === null || hour < minSlot || hour > maxSlot) {
      return {
        status: 'out_of_range',
        reason: `The time "${afterMatch[0].trim()}" does not match a slot in today’s timetable (${getSlotRangeLabel(
          minSlot,
          maxSlot,
          config,
        )}).`,
      };
    }
    const fromSlot = hour;
    const toSlot = maxSlot;
    return {
      status: 'ok',
      fromSlot,
      toSlot,
      timeNote: `Interpreted "${afterMatch[0].trim()}" as unavailable from the ${getSlotLabel(
        fromSlot,
        config,
      )} slot onwards (${getSlotRangeLabel(fromSlot, toSlot, config)}).`,
    };
  }

  // 3. Till / until / before / up to: "till 12", "until 12", "before 11", or Hindi/Marathi "12 till"
  const tillRegex = new RegExp(
    `\\b(?:till|until|before|up\\s*to|upto)\\s+(${hourToken})\\b|\\b(${hourToken})\\s+till\\b`,
    'i',
  );
  const tillMatch = normalized.match(tillRegex);
  if (tillMatch) {
    const hour = parseHourBoundary(tillMatch[1] ?? tillMatch[2]);
    if (hour === null || hour <= minSlot || hour > endHour) {
      return {
        status: 'out_of_range',
        reason: `The time "${tillMatch[0].trim()}" does not match slots in today’s timetable (${getSlotRangeLabel(
          minSlot,
          maxSlot,
          config,
        )}).`,
      };
    }
    const fromSlot = minSlot;
    const toSlot = hour - 1;
    return {
      status: 'ok',
      fromSlot,
      toSlot,
      timeNote: `Interpreted "${tillMatch[0].trim()}" as unavailable up to ${
        hour === 13 ? '1:00 PM' : `${hour}:00`
      } (${getSlotRangeLabel(fromSlot, toSlot, config)}).`,
    };
  }

  // 4. Single specific slot: "at 11", "during 12", "in 10"
  const atRegex = new RegExp(`\\b(?:at|during|in)\\s+(${hourToken})\\b`, 'i');
  const atMatch = normalized.match(atRegex);
  if (atMatch) {
    const hour = parseHourBoundary(atMatch[1]);
    if (hour === null || hour < minSlot || hour > maxSlot) {
      return {
        status: 'out_of_range',
        reason: `The time "${atMatch[0].trim()}" is outside today’s timetable (${getSlotRangeLabel(
          minSlot,
          maxSlot,
          config,
        )}).`,
      };
    }
    return {
      status: 'ok',
      fromSlot: hour,
      toSlot: hour,
      timeNote: `Interpreted "${atMatch[0].trim()}" as the ${getSlotLabel(
        hour,
        config,
      )} slot.`,
    };
  }

  // 5. Full day phrases: "today", "all day", "full day", "whole day"
  const fullDayRegex = /\b(?:today|all\s+day|full\s+day|whole\s+day|entire\s+day)\b/i;
  const fullDayMatch = normalized.match(fullDayRegex);
  if (fullDayMatch) {
    return {
      status: 'ok',
      fromSlot: minSlot,
      toSlot: maxSlot,
      timeNote: `Interpreted "${fullDayMatch[0].trim()}" as all slots today (${getSlotRangeLabel(
        minSlot,
        maxSlot,
        config,
      )}).`,
    };
  }

  // 6. Ambiguous time words
  if (/\b(?:later|soon|sometime|half\s*day|morning|afternoon|evening|shortly|while)\b/i.test(normalized)) {
    return {
      status: 'ambiguous',
      reason: 'The time window is too vague to update the timetable safely.',
    };
  }

  // 7. Missing time entirely (e.g. "Patil is absent")
  return {
    status: 'missing',
    reason: 'No time period was specified.',
  };
}

function listKnownResources(config: TimetableConfig): string {
  const teachers = config.teachers.join(', ');
  const rooms = Object.keys(config.rooms)
    .map((r) => formatRoomName(r, config))
    .join(', ');
  return `Faculty: ${teachers}. Rooms: ${rooms}.`;
}

export function buildParseSuccessFromStructured(
  entities: Array<{ name: string; type: ResourceType }>,
  fromSlot: number,
  toSlot: number,
  timeNote: string,
  config: TimetableConfig,
  parserUsed: 'rules' | 'llm',
  llmFallbackReason?: string,
): ParseResult {
  const entityNames = entities
    .map((e) => (e.type === 'room' ? formatRoomName(e.name, config) : e.name))
    .join(' & ');

  const rangeLabel = getSlotRangeLabel(fromSlot, toSlot, config);
  const interpretation = `${entityNames} unavailable for ${rangeLabel}`;

  return {
    ok: true,
    entities,
    fromSlot,
    toSlot,
    interpretation,
    timeNote,
    parserUsed,
    llmFallbackReason,
  };
}

export function parseDisruptionMessage(
  rawMessage: string,
  config: TimetableConfig,
  llmFallbackReason?: string,
): ParseResult {
  const trimmed = rawMessage.trim();
  if (!trimmed) {
    return {
      ok: false,
      question:
        'Please describe the disruption — for example, "Patil sir is on leave after 11" or "Lab 2 PCs are down today".',
      parserUsed: 'rules',
      llmFallbackReason,
    };
  }

  const normalized = normalizeText(trimmed);
  const entities = extractEntities(normalized, config);
  const timeResult = parseTimeWindow(normalized, config);

  if (entities.length === 0 && timeResult.status !== 'ok') {
    return {
      ok: false,
      question: `Which faculty member or room is unavailable, and for which time slots (10-11, 11-12, 12-1, or today)? ${listKnownResources(
        config,
      )}`,
      parserUsed: 'rules',
      llmFallbackReason,
    };
  }

  if (entities.length === 0) {
    if (timeResult.status === 'ok') {
      const knownTime = getSlotRangeLabel(
        timeResult.fromSlot,
        timeResult.toSlot,
        config,
      );
      return {
        ok: false,
        understoodSoFar: `Time window looks like ${knownTime}`,
        question: `I caught the time (${knownTime}), but I couldn't match a known faculty member or room. Who or what is unavailable? ${listKnownResources(
          config,
        )}`,
        parserUsed: 'rules',
        llmFallbackReason,
      };
    }
    return {
      ok: false,
      question: `Which faculty member or room is unavailable, and for which time slots (10-11, 11-12, 12-1, or today)? ${listKnownResources(
        config,
      )}`,
      parserUsed: 'rules',
      llmFallbackReason,
    };
  }

  if (timeResult.status !== 'ok') {
    const names = entities
      .map((e) => (e.type === 'room' ? formatRoomName(e.name, config) : e.name))
      .join(' & ');

    const hint =
      timeResult.status === 'out_of_range' || timeResult.status === 'ambiguous'
        ? `${timeResult.reason} `
        : '';

    return {
      ok: false,
      understoodSoFar: `${names} unavailable`,
      question: `${hint}Which time slots are affected for ${names}? For example: "after 11", "from 11 to 12", "till 12", "at 11", or "today".`,
      parserUsed: 'rules',
      llmFallbackReason,
    };
  }

  return buildParseSuccessFromStructured(
    entities,
    timeResult.fromSlot,
    timeResult.toSlot,
    timeResult.timeNote,
    config,
    'rules',
    llmFallbackReason,
  );
}

export function createDisruptionsFromParse(
  parsed: Extract<ParseResult, { ok: true }>,
  rawMessage: string,
  idPrefix: string,
): Disruption[] {
  return parsed.entities.map((entity, idx) => ({
    id: `${idPrefix}-${idx}`,
    name: entity.name,
    type: entity.type,
    fromSlot: parsed.fromSlot,
    toSlot: parsed.toSlot,
    sourceMessage: rawMessage.trim(),
    interpretationNote: parsed.timeNote,
  }));
}
