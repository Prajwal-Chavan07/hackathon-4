import type {
  BaseSession,
  Disruption,
  ResolutionResult,
  ResourceType,
  SessionChangeReport,
  SessionSnapshot,
  SessionState,
  TimetableConfig,
  ValidationIssue,
  ValidationResult,
} from './types';

export const SLOT_COST = 1000;
export const TEACHER_COST = 100;
export const TEACHER_LOAD_WEIGHT = 5;
export const ROOM_COST = 10;

export function createInitialSessions(config: TimetableConfig): SessionState[] {
  return config.sessions.map((s) => ({
    ...s,
    original: {
      slot: s.slot,
      teacher: s.teacher,
      room: s.room,
    },
    cancelled: false,
    changedFields: {
      slot: false,
      teacher: false,
      room: false,
    },
  }));
}

export function getSlotLabel(slotId: number, config: TimetableConfig): string {
  return config.slots.find((s) => s.id === slotId)?.label ?? `${slotId}-${slotId + 1}`;
}

export function getSlotRangeLabel(
  fromSlot: number,
  toSlot: number,
  config: TimetableConfig,
): string {
  const from = getSlotLabel(fromSlot, config).split('-')[0];
  const to = getSlotLabel(toSlot, config).split('-')[1];
  return `${from}-${to}`;
}

export function formatRoomName(room: string, config: TimetableConfig): string {
  const meta = config.rooms[room];
  if (!meta) return room;
  return meta.isLab ? room : `Room ${room}`;
}

export function getBaseAvailableSlots(
  resourceName: string,
  config: TimetableConfig,
): number[] {
  const slotSet = new Set<number>();

  const free = config.freePeriods[resourceName];
  if (free) {
    for (const s of free.slots) {
      slotSet.add(s);
    }
  }

  for (const session of config.sessions) {
    if (session.teacher === resourceName || session.room === resourceName) {
      slotSet.add(session.slot);
    }
  }

  return Array.from(slotSet).sort((a, b) => a - b);
}

export function getDisruptionCovering(
  resourceName: string,
  slot: number,
  disruptions: Disruption[],
): Disruption | undefined {
  return disruptions.find(
    (d) =>
      d.name === resourceName && slot >= d.fromSlot && slot <= d.toSlot,
  );
}

export function isResourceAvailable(
  resourceName: string,
  slot: number,
  disruptions: Disruption[],
  config: TimetableConfig,
): boolean {
  const baseSlots = getBaseAvailableSlots(resourceName, config);
  if (!baseSlots.includes(slot)) {
    return false;
  }
  return !getDisruptionCovering(resourceName, slot, disruptions);
}

export function getResourceType(
  name: string,
  config: TimetableConfig,
): ResourceType | null {
  if (config.teachers.includes(name)) return 'teacher';
  if (Object.prototype.hasOwnProperty.call(config.rooms, name)) return 'room';
  return null;
}

export function getAvailabilitySummary(
  resourceName: string,
  disruptions: Disruption[],
  config: TimetableConfig,
): string {
  const validSlots = config.slots
    .map((s) => s.id)
    .filter((id) => isResourceAvailable(resourceName, id, disruptions, config));

  if (validSlots.length === 0) return 'no slots';

  // Compress contiguous slot runs
  const runs: string[] = [];
  let start = validSlots[0];
  let prev = validSlots[0];

  for (let i = 1; i < validSlots.length; i++) {
    if (validSlots[i] === prev + 1) {
      prev = validSlots[i];
    } else {
      runs.push(getSlotRangeLabel(start, prev, config));
      start = validSlots[i];
      prev = validSlots[i];
    }
  }
  runs.push(getSlotRangeLabel(start, prev, config));
  return runs.join(', ');
}

function getSessionViolationReasons(
  session: SessionState,
  allActive: SessionState[],
  disruptions: Disruption[],
  config: TimetableConfig,
): string[] {
  const reasons: string[] = [];

  const teacherDisruption = getDisruptionCovering(
    session.teacher,
    session.slot,
    disruptions,
  );
  if (teacherDisruption) {
    reasons.push(
      `${session.teacher} is unavailable (${getSlotRangeLabel(
        teacherDisruption.fromSlot,
        teacherDisruption.toSlot,
        config,
      )})`,
    );
  } else if (
    !getBaseAvailableSlots(session.teacher, config).includes(session.slot)
  ) {
    reasons.push(
      `${session.teacher} is not free at ${getSlotLabel(session.slot, config)}`,
    );
  }

  const roomDisruption = getDisruptionCovering(
    session.room,
    session.slot,
    disruptions,
  );
  if (roomDisruption) {
    reasons.push(
      `${formatRoomName(session.room, config)} is unavailable (${getSlotRangeLabel(
        roomDisruption.fromSlot,
        roomDisruption.toSlot,
        config,
      )})`,
    );
  } else if (
    !getBaseAvailableSlots(session.room, config).includes(session.slot)
  ) {
    reasons.push(
      `${formatRoomName(session.room, config)} is not free at ${getSlotLabel(
        session.slot,
        config,
      )}`,
    );
  }

  const roomMeta = config.rooms[session.room];
  if (!roomMeta) {
    reasons.push(`Room "${session.room}" does not exist in config`);
  } else if (session.isLab && !roomMeta.isLab) {
    reasons.push(
      `${session.subject} is a lab session and cannot use non-lab ${formatRoomName(
        session.room,
        config,
      )}`,
    );
  } else if (!session.isLab && roomMeta.isLab) {
    reasons.push(
      `${session.subject} is a lecture and should not use ${session.room}`,
    );
  }

  // Only flag clashes if checking against other active sessions
  for (const other of allActive) {
    if (other.id === session.id || other.slot !== session.slot) continue;
    if (other.teacher === session.teacher) {
      reasons.push(
        `Teacher clash with ${other.className} ${other.subject} (${session.teacher})`,
      );
    }
    if (other.className === session.className) {
      reasons.push(
        `Class clash with ${other.subject} (${session.className})`,
      );
    }
    if (other.room === session.room) {
      reasons.push(
        `Room clash with ${other.className} ${other.subject} (${formatRoomName(
          session.room,
          config,
        )})`,
      );
    }
  }

  return Array.from(new Set(reasons));
}

export function validateTimetable(
  sessions: Array<BaseSession & { cancelled?: boolean }>,
  disruptions: Disruption[],
  config: TimetableConfig,
): ValidationResult {
  const issues: ValidationIssue[] = [];
  const active = sessions.filter((s) => !s.cancelled);

  // Pairwise clash checks
  for (let i = 0; i < active.length; i++) {
    for (let j = i + 1; j < active.length; j++) {
      const a = active[i];
      const b = active[j];
      if (a.slot !== b.slot) continue;

      const slotLabel = getSlotLabel(a.slot, config);

      if (a.teacher === b.teacher) {
        issues.push({
          code: 'TEACHER_CLASH',
          sessionIds: [a.id, b.id],
          message: `Teacher clash at ${slotLabel}: ${a.teacher} assigned to both ${a.className} ${a.subject} and ${b.className} ${b.subject}.`,
        });
      }
      if (a.className === b.className) {
        issues.push({
          code: 'CLASS_CLASH',
          sessionIds: [a.id, b.id],
          message: `Class clash at ${slotLabel}: ${a.className} has both ${a.subject} and ${b.subject}.`,
        });
      }
      if (a.room === b.room) {
        issues.push({
          code: 'ROOM_CLASH',
          sessionIds: [a.id, b.id],
          message: `Room clash at ${slotLabel}: ${formatRoomName(
            a.room,
            config,
          )} assigned to both ${a.className} ${a.subject} and ${b.className} ${b.subject}.`,
        });
      }
    }
  }

  // Availability & room type checks
  for (const s of active) {
    const slotLabel = getSlotLabel(s.slot, config);

    if (!config.teachers.includes(s.teacher)) {
      issues.push({
        code: 'TEACHER_UNAVAILABLE',
        sessionIds: [s.id],
        message: `Unknown teacher "${s.teacher}" assigned to ${s.className} ${s.subject}.`,
      });
    } else if (!isResourceAvailable(s.teacher, s.slot, disruptions, config)) {
      issues.push({
        code: 'TEACHER_UNAVAILABLE',
        sessionIds: [s.id],
        message: `${s.teacher} is unavailable at ${slotLabel} for ${s.className} ${s.subject}.`,
      });
    }

    const roomMeta = config.rooms[s.room];
    if (!roomMeta) {
      issues.push({
        code: 'ROOM_UNAVAILABLE',
        sessionIds: [s.id],
        message: `Unknown room "${s.room}" assigned to ${s.className} ${s.subject}.`,
      });
    } else {
      if (!isResourceAvailable(s.room, s.slot, disruptions, config)) {
        issues.push({
          code: 'ROOM_UNAVAILABLE',
          sessionIds: [s.id],
          message: `${formatRoomName(s.room, config)} is unavailable at ${slotLabel} for ${s.className} ${s.subject}.`,
        });
      }
      if (s.isLab && !roomMeta.isLab) {
        issues.push({
          code: 'ROOM_TYPE_MISMATCH',
          sessionIds: [s.id],
          message: `Lab session ${s.className} ${s.subject} is placed in non-lab ${formatRoomName(
            s.room,
            config,
          )}.`,
        });
      } else if (!s.isLab && roomMeta.isLab) {
        issues.push({
          code: 'ROOM_TYPE_MISMATCH',
          sessionIds: [s.id],
          message: `Lecture ${s.className} ${s.subject} should not be placed in lab ${s.room}.`,
        });
      }
    }
  }

  return {
    valid: issues.length === 0,
    issues,
  };
}

interface CandidateAssignment {
  slot: number;
  teacher: string;
  room: string;
  baseCost: number;
  teacherChanged: boolean;
}

function generateCandidates(
  session: SessionState,
  fixedSessions: SessionState[],
  disruptions: Disruption[],
  config: TimetableConfig,
): CandidateAssignment[] {
  const candidates: CandidateAssignment[] = [];
  const validRooms = Object.entries(config.rooms)
    .filter(([, meta]) => meta.isLab === session.isLab)
    .map(([roomId]) => roomId);

  for (const slotObj of config.slots) {
    const slot = slotObj.id;

    // Class clash with fixed sessions
    const classBusy = fixedSessions.some(
      (f) => f.slot === slot && f.className === session.className,
    );
    if (classBusy) continue;

    for (const teacher of config.teachers) {
      if (!isResourceAvailable(teacher, slot, disruptions, config)) continue;
      const teacherBusy = fixedSessions.some(
        (f) => f.slot === slot && f.teacher === teacher,
      );
      if (teacherBusy) continue;

      for (const room of validRooms) {
        if (!isResourceAvailable(room, slot, disruptions, config)) continue;
        const roomBusy = fixedSessions.some(
          (f) => f.slot === slot && f.room === room,
        );
        if (roomBusy) continue;

        let baseCost = 0;
        if (slot !== session.slot) baseCost += SLOT_COST;
        const teacherChanged = teacher !== session.teacher;
        if (teacherChanged) baseCost += TEACHER_COST;
        if (room !== session.room) baseCost += ROOM_COST;

        // Subtle tie-breaker preferring original values if equal cost
        if (slot !== session.original.slot) baseCost += 0.5;
        if (teacher !== session.original.teacher) baseCost += 0.2;
        if (room !== session.original.room) baseCost += 0.1;

        candidates.push({
          slot,
          teacher,
          room,
          baseCost,
          teacherChanged,
        });
      }
    }
  }

  candidates.sort((a, b) => a.baseCost - b.baseCost);
  return candidates;
}

function buildTeacherLoadMap(sessions: SessionState[]): Map<string, number> {
  const map = new Map<string, number>();
  for (const s of sessions) {
    if (s.cancelled) continue;
    map.set(s.teacher, (map.get(s.teacher) ?? 0) + 1);
  }
  return map;
}

function hasClashWithAssigned(
  session: SessionState,
  candidate: CandidateAssignment,
  assigned: Array<{ session: SessionState; assignment: CandidateAssignment }>,
): boolean {
  for (const item of assigned) {
    if (item.assignment.slot !== candidate.slot) continue;
    if (item.assignment.teacher === candidate.teacher) return true;
    if (item.session.className === session.className) return true;
    if (item.assignment.room === candidate.room) return true;
  }
  return false;
}

function buildChangeReason(
  session: SessionState,
  after: SessionSnapshot,
  loadBefore: number,
  allDisruptions: Disruption[],
  config: TimetableConfig,
): string {
  const parts: string[] = [];
  const newSlotLabel = getSlotLabel(after.slot, config);
  const oldSlotLabel = getSlotLabel(session.slot, config);
  const newRoomLabel = formatRoomName(after.room, config);

  const teacherAvail = getAvailabilitySummary(
    after.teacher,
    allDisruptions,
    config,
  );
  const roomAvail = getAvailabilitySummary(after.room, allDisruptions, config);

  if (after.slot !== session.slot) {
    parts.push(`Moved from ${oldSlotLabel} to ${newSlotLabel}`);
  }

  if (after.teacher !== session.teacher) {
    const loadText =
      loadBefore === 0
        ? 'lowest current load (0 classes)'
        : `lowest available load (${loadBefore} class${loadBefore === 1 ? '' : 'es'})`;
    parts.push(
      `${after.teacher} is free ${teacherAvail} and has no other class at ${newSlotLabel} — ${loadText}`,
    );
  } else {
    parts.push(`${after.teacher} is free ${teacherAvail} at ${newSlotLabel}`);
  }

  if (after.room !== session.room) {
    const typeText = session.isLab ? 'lab' : 'classroom';
    parts.push(`${newRoomLabel} (${typeText}) is free ${roomAvail}`);
  } else if (after.slot !== session.slot) {
    parts.push(`${newRoomLabel} is free at ${newSlotLabel}`);
  }

  if (after.slot !== session.slot) {
    parts.push(`${session.className} has no clash at ${newSlotLabel}`);
  }

  return parts.join('; ') + '.';
}

function buildUnfixableReason(
  session: SessionState,
  fixedSessions: SessionState[],
  allDisruptions: Disruption[],
  config: TimetableConfig,
): string {
  const roomType = session.isLab ? 'lab' : 'classroom';
  const validRooms = Object.entries(config.rooms)
    .filter(([, meta]) => meta.isLab === session.isLab)
    .map(([id]) => id);

  const freeLabSlotCount = config.slots.filter((sl) =>
    validRooms.some((r) => isResourceAvailable(r, sl.id, allDisruptions, config)),
  ).length;

  const freeTeacherSlotCount = config.slots.filter((sl) =>
    config.teachers.some((t) =>
      isResourceAvailable(t, sl.id, allDisruptions, config),
    ),
  ).length;

  if (freeLabSlotCount === 0) {
    return `No ${roomType} (${validRooms.map((r) => formatRoomName(r, config)).join(', ')}) is available in any time slot.`;
  }
  if (freeTeacherSlotCount === 0) {
    return `No faculty member in the timetable is available in any time slot.`;
  }

  const slotChecks = config.slots.map((sl) => {
    const hasTeacher = config.teachers.some(
      (t) =>
        isResourceAvailable(t, sl.id, allDisruptions, config) &&
        !fixedSessions.some((f) => f.slot === sl.id && f.teacher === t),
    );
    const hasRoom = validRooms.some(
      (r) =>
        isResourceAvailable(r, sl.id, allDisruptions, config) &&
        !fixedSessions.some((f) => f.slot === sl.id && f.room === r),
    );
    const classFree = !fixedSessions.some(
      (f) => f.slot === sl.id && f.className === session.className,
    );

    if (!classFree) return `${sl.label}: ${session.className} busy`;
    if (!hasTeacher) return `${sl.label}: no free faculty`;
    if (!hasRoom) return `${sl.label}: no free ${roomType}`;
    return `${sl.label}: conflict with another disrupted session`;
  });

  return `No valid (slot, faculty, ${roomType}) combination exists — ${slotChecks.join('; ')}.`;
}

export function buildStudentNotice(
  changes: SessionChangeReport[],
  config: TimetableConfig,
): string {
  const actionable = changes.filter((c) => c.status !== 'unchanged');
  if (actionable.length === 0) {
    return 'No classes are affected. Today’s timetable continues as scheduled.';
  }

  const byClass = new Map<string, SessionChangeReport[]>();
  for (const ch of actionable) {
    const list = byClass.get(ch.className) ?? [];
    list.push(ch);
    byClass.set(ch.className, list);
  }

  const lines: string[] = ['*Timetable Update — Today*'];
  const sortedClasses = Array.from(byClass.keys()).sort();

  for (const cls of sortedClasses) {
    lines.push('');
    lines.push(`*${cls}*`);
    const items = byClass.get(cls) ?? [];
    items.sort((a, b) => a.before.slot - b.before.slot);

    for (const item of items) {
      const oldTime = getSlotLabel(item.before.slot, config);
      if (item.status === 'cancelled' || !item.after) {
        lines.push(
          `• ${item.subject} (${oldTime}): *CANCELLED* — no replacement faculty/room available.`,
        );
        continue;
      }

      const newTime = getSlotLabel(item.after.slot, config);
      const roomText = formatRoomName(item.after.room, config);
      const moved = item.after.slot !== item.before.slot;
      const teacherChanged = item.after.teacher !== item.before.teacher;
      const roomChanged = item.after.room !== item.before.room;

      const parts: string[] = [];
      if (moved) {
        parts.push(`moved to ${newTime} (was ${oldTime})`);
      }
      parts.push(`Faculty: ${item.after.teacher}`);
      parts.push(`Room: ${roomText}`);

      if (!moved && !teacherChanged && !roomChanged) continue;

      if (moved) {
        lines.push(`• ${item.subject}: ${parts.join(', ')}.`);
      } else {
        lines.push(`• ${item.subject} (${oldTime}): ${parts.join(', ')}.`);
      }
    }
  }

  lines.push('');
  lines.push('Please note the change and be on time.');
  return lines.join('\n');
}

function isModifiedFromOriginal(s: SessionState): boolean {
  return (
    s.slot !== s.original.slot ||
    s.teacher !== s.original.teacher ||
    s.room !== s.original.room
  );
}

export function applyDisruptions(
  currentSessions: SessionState[],
  existingDisruptions: Disruption[],
  newDisruptions: Disruption[],
  config: TimetableConfig,
): ResolutionResult {
  const allDisruptions = [...existingDisruptions, ...newDisruptions];
  const activeSessions = currentSessions.filter((s) => !s.cancelled);

  // Identify affected active sessions after adding the disruption(s)
  const affectedMap = new Map<string, string[]>();

  for (const s of activeSessions) {
    const reasons = getSessionViolationReasons(
      s,
      activeSessions,
      allDisruptions,
      config,
    );
    if (reasons.length > 0) {
      affectedMap.set(s.id, reasons);
    }
  }

  const invalidatedEarlierFixes: string[] = [];
  const affectedSessionsInfo: ResolutionResult['affectedSessions'] = [];

  for (const s of activeSessions) {
    const reasons = affectedMap.get(s.id);
    if (!reasons) continue;
    const wasEarlierFix = isModifiedFromOriginal(s);
    if (wasEarlierFix) {
      const msg = `Earlier fix for ${s.className} ${s.subject} is no longer valid because ${reasons.join(
        ' and ',
      )}.`;
      invalidatedEarlierFixes.push(msg);
    }
    affectedSessionsInfo.push({
      sessionId: s.id,
      className: s.className,
      subject: s.subject,
      slot: s.slot,
      reasons,
      wasEarlierFix,
    });
  }

  // If nothing active is affected, check if previously cancelled sessions stay cancelled
  if (affectedSessionsInfo.length === 0) {
    const validation = validateTimetable(currentSessions, allDisruptions, config);
    const notice = buildStudentNotice([], config);
    return {
      sessions: currentSessions,
      disruptions: allDisruptions,
      affectedSessions: [],
      invalidatedEarlierFixes: [],
      changes: [],
      validation,
      studentNotice: notice,
      unresolvedCount: currentSessions.filter((s) => s.cancelled).length,
      unchangedMessage:
        'No scheduled classes are affected by this disruption. The current timetable remains valid.',
    };
  }

  const fixedSessions = activeSessions.filter((s) => !affectedMap.has(s.id));
  const sessionsToSolve = activeSessions.filter((s) => affectedMap.has(s.id));

  // Generate candidates per affected session against fixedSessions
  const candidatesById = new Map<string, CandidateAssignment[]>();
  for (const s of sessionsToSolve) {
    candidatesById.set(
      s.id,
      generateCandidates(s, fixedSessions, allDisruptions, config),
    );
  }

  // Order most constrained sessions first (fewest candidates)
  sessionsToSolve.sort(
    (a, b) =>
      (candidatesById.get(a.id)?.length ?? 0) -
      (candidatesById.get(b.id)?.length ?? 0),
  );

  // Branch-and-bound DFS maximizing rescued sessions first, then minimizing total cost
  const baseLoads = buildTeacherLoadMap(fixedSessions);

  interface BestSolution {
    solvedCount: number;
    totalCost: number;
    assignments: Map<string, CandidateAssignment | null>;
    loadSnapshotBefore: Map<string, number>;
  }

  let best: BestSolution = {
    solvedCount: -1,
    totalCost: Number.POSITIVE_INFINITY,
    assignments: new Map(),
    loadSnapshotBefore: new Map(),
  };

  const currentAssigned: Array<{
    session: SessionState;
    assignment: CandidateAssignment;
  }> = [];
  const currentMap = new Map<string, CandidateAssignment | null>();
  const currentLoadBefore = new Map<string, number>();

  function dfs(index: number, solvedCount: number, costSoFar: number) {
    const remaining = sessionsToSolve.length - index;

    // Upper-bound pruning
    if (solvedCount + remaining < best.solvedCount) return;
    if (solvedCount + remaining === best.solvedCount && costSoFar >= best.totalCost) {
      return;
    }

    if (index === sessionsToSolve.length) {
      best = {
        solvedCount,
        totalCost: costSoFar,
        assignments: new Map(currentMap),
        loadSnapshotBefore: new Map(currentLoadBefore),
      };
      return;
    }

    const session = sessionsToSolve[index];
    const cands = candidatesById.get(session.id) ?? [];

    // Try feasible candidates ordered by dynamic cost including teacher load
    const feasible = cands
      .filter((c) => !hasClashWithAssigned(session, c, currentAssigned))
      .map((c) => {
        const load = baseLoads.get(c.teacher) ?? 0;
        const stepCost =
          c.baseCost + (c.teacherChanged ? load * TEACHER_LOAD_WEIGHT : 0);
        return { cand: c, stepCost, load };
      })
      .sort((a, b) => a.stepCost - b.stepCost);

    for (const item of feasible) {
      const prevLoad = baseLoads.get(item.cand.teacher) ?? 0;
      baseLoads.set(item.cand.teacher, prevLoad + 1);
      currentAssigned.push({ session, assignment: item.cand });
      currentMap.set(session.id, item.cand);
      currentLoadBefore.set(session.id, item.load);

      dfs(index + 1, solvedCount + 1, costSoFar + item.stepCost);

      currentAssigned.pop();
      currentMap.delete(session.id);
      currentLoadBefore.delete(session.id);
      baseLoads.set(item.cand.teacher, prevLoad);
    }

    // Only allow skipping (marking cancelled) if a strictly better full solve isn't already known
    if (solvedCount + (remaining - 1) >= best.solvedCount) {
      currentMap.set(session.id, null);
      dfs(index + 1, solvedCount, costSoFar);
      currentMap.delete(session.id);
    }
  }

  dfs(0, 0, 0);

  // Build updated sessions and change report
  const changes: SessionChangeReport[] = [];
  const nextSessions: SessionState[] = currentSessions.map((s) => {
    if (!affectedMap.has(s.id)) {
      return { ...s };
    }

    const assignment = best.assignments.get(s.id) ?? null;
    const before: SessionSnapshot = {
      slot: s.slot,
      teacher: s.teacher,
      room: s.room,
    };
    const invalidatedEarlierFix = isModifiedFromOriginal(s)
      ? `Earlier fix for ${s.className} ${s.subject} is no longer valid because ${(
          affectedMap.get(s.id) ?? []
        ).join(' and ')}.`
      : undefined;

    if (!assignment) {
      const cancelReason = buildUnfixableReason(
        s,
        [
          ...fixedSessions,
          ...sessionsToSolve
            .filter((o) => o.id !== s.id && best.assignments.get(o.id))
            .map((o) => {
              const a = best.assignments.get(o.id)!;
              return { ...o, slot: a.slot, teacher: a.teacher, room: a.room };
            }),
        ],
        allDisruptions,
        config,
      );

      changes.push({
        sessionId: s.id,
        className: s.className,
        subject: s.subject,
        isLab: s.isLab,
        status: 'cancelled',
        before,
        after: null,
        reason: cancelReason,
        invalidatedEarlierFix,
      });

      return {
        ...s,
        cancelled: true,
        cancelReason,
        lastChangeReason: cancelReason,
        changedFields: {
          slot: false,
          teacher: false,
          room: false,
        },
      };
    }

    const after: SessionSnapshot = {
      slot: assignment.slot,
      teacher: assignment.teacher,
      room: assignment.room,
    };
    const loadBefore = best.loadSnapshotBefore.get(s.id) ?? 0;
    const reason = buildChangeReason(
      s,
      after,
      loadBefore,
      allDisruptions,
      config,
    );

    changes.push({
      sessionId: s.id,
      className: s.className,
      subject: s.subject,
      isLab: s.isLab,
      status: 'updated',
      before,
      after,
      reason,
      invalidatedEarlierFix,
    });

    return {
      ...s,
      slot: after.slot,
      teacher: after.teacher,
      room: after.room,
      cancelled: false,
      cancelReason: undefined,
      lastChangeReason: reason,
      changedFields: {
        slot: after.slot !== s.original.slot,
        teacher: after.teacher !== s.original.teacher,
        room: after.room !== s.original.room,
      },
    };
  });

  // Sort timetable naturally by slot, then className
  nextSessions.sort((a, b) => {
    if (a.slot !== b.slot) return a.slot - b.slot;
    return a.className.localeCompare(b.className);
  });

  const validation = validateTimetable(nextSessions, allDisruptions, config);
  const studentNotice = buildStudentNotice(changes, config);

  return {
    sessions: nextSessions,
    disruptions: allDisruptions,
    affectedSessions: affectedSessionsInfo,
    invalidatedEarlierFixes,
    changes,
    validation,
    studentNotice,
    unresolvedCount: nextSessions.filter((s) => s.cancelled).length,
  };
}
