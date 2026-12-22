export interface TimeSlot {
  id: number;
  label: string;
  startDisplay: string;
  meridiem: string;
  endDisplay: string;
}

export interface RoomMeta {
  isLab: boolean;
  label: string;
}

export interface FreePeriodMeta {
  slots: number[];
  label: string;
}

export interface TimetableConfig {
  college: string;
  department: string;
  event: string;
  dayLabel: string;
  slots: TimeSlot[];
  teachers: string[];
  rooms: Record<string, RoomMeta>;
  freePeriods: Record<string, FreePeriodMeta>;
  sessions: BaseSession[];
}

export interface BaseSession {
  id: string;
  slot: number;
  className: string;
  subject: string;
  teacher: string;
  room: string;
  isLab: boolean;
}

export interface SessionSnapshot {
  slot: number;
  teacher: string;
  room: string;
}

export interface SessionState extends BaseSession {
  original: SessionSnapshot;
  cancelled: boolean;
  cancelReason?: string;
  lastChangeReason?: string;
  changedFields: {
    slot: boolean;
    teacher: boolean;
    room: boolean;
  };
}

export type ResourceType = 'teacher' | 'room';

export interface Disruption {
  id: string;
  name: string;
  type: ResourceType;
  fromSlot: number;
  toSlot: number;
  sourceMessage: string;
  interpretationNote?: string;
}

export interface ValidationIssue {
  code:
    | 'TEACHER_CLASH'
    | 'CLASS_CLASH'
    | 'ROOM_CLASH'
    | 'TEACHER_UNAVAILABLE'
    | 'ROOM_UNAVAILABLE'
    | 'ROOM_TYPE_MISMATCH';
  sessionIds: string[];
  message: string;
}

export interface ValidationResult {
  valid: boolean;
  issues: ValidationIssue[];
}

export interface SessionChangeReport {
  sessionId: string;
  className: string;
  subject: string;
  isLab: boolean;
  status: 'updated' | 'cancelled' | 'unchanged';
  before: SessionSnapshot;
  after: SessionSnapshot | null;
  reason: string;
  invalidatedEarlierFix?: string;
}

export interface ParsedDisruptionSuccess {
  ok: true;
  entities: Array<{ name: string; type: ResourceType }>;
  fromSlot: number;
  toSlot: number;
  interpretation: string;
  timeNote: string;
  parserUsed: 'rules' | 'llm';
  llmFallbackReason?: string;
}

export interface ParsedDisruptionClarify {
  ok: false;
  question: string;
  understoodSoFar?: string;
  parserUsed: 'rules' | 'llm';
  llmFallbackReason?: string;
}

export type ParseResult = ParsedDisruptionSuccess | ParsedDisruptionClarify;

export interface ResolutionResult {
  sessions: SessionState[];
  disruptions: Disruption[];
  affectedSessions: Array<{
    sessionId: string;
    className: string;
    subject: string;
    slot: number;
    reasons: string[];
    wasEarlierFix: boolean;
  }>;
  invalidatedEarlierFixes: string[];
  changes: SessionChangeReport[];
  validation: ValidationResult;
  studentNotice: string;
  unresolvedCount: number;
  unchangedMessage?: string;
}

export interface HistoryEntry {
  id: string;
  timestamp: string;
  rawMessage: string;
  parsed: ParsedDisruptionSuccess;
  resolution: ResolutionResult;
}

export interface LLMSettings {
  enabled: boolean;
  baseUrl: string;
  model: string;
  apiKey: string;
}
