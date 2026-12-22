import assert from 'node:assert/strict';
import configData from '../../data/timetableConfig.json';
import type { TimetableConfig } from '../types';
import {
  applyDisruptions,
  createInitialSessions,
  validateTimetable,
} from '../scheduler';
import {
  createDisruptionsFromParse,
  parseDisruptionMessage,
} from '../parser';

const config = configData as TimetableConfig;

function runStep(
  label: string,
  fn: () => void,
) {
  try {
    fn();
    console.log(`PASS: ${label}`);
  } catch (err) {
    console.error(`FAIL: ${label}`);
    throw err;
  }
}

function runMessage(
  msg: string,
  sessions = createInitialSessions(config),
  existingDisruptions: ReturnType<typeof createDisruptionsFromParse> = [],
  idPrefix = 'test',
) {
  const parsed = parseDisruptionMessage(msg, config);
  assert.equal(parsed.ok, true, `Expected message "${msg}" to parse cleanly.`);
  const newDisruptions = createDisruptionsFromParse(parsed, msg, idPrefix);
  const resolution = applyDisruptions(
    sessions,
    existingDisruptions,
    newDisruptions,
    config,
  );
  return { parsed, resolution };
}

// Case 1: Phrasing equivalence — "Patil sir is on leave after 11" vs "Patil sir won't be there post 11"
runStep('Case 1: Patil phrasing equivalence & lowest-load tie break', () => {
  const a = runMessage('Patil sir is on leave after 11');
  const b = runMessage("Patil sir won't be there post 11");

  assert.equal(a.parsed.fromSlot, 11);
  assert.equal(a.parsed.toSlot, 12);
  assert.equal(b.parsed.fromSlot, 11);
  assert.equal(b.parsed.toSlot, 12);

  assert.equal(a.resolution.validation.valid, true);
  assert.equal(b.resolution.validation.valid, true);

  const simplify = (sessions: typeof a.resolution.sessions) =>
    sessions.map((s) => ({
      id: s.id,
      slot: s.slot,
      className: s.className,
      subject: s.subject,
      teacher: s.teacher,
      room: s.room,
      cancelled: s.cancelled,
    }));

  assert.deepEqual(simplify(a.resolution.sessions), simplify(b.resolution.sessions));

  const s1 = a.resolution.sessions.find((s) => s.id === 's1')!;
  const s3 = a.resolution.sessions.find((s) => s.id === 's3')!;
  assert.equal(s1.slot, 10);
  assert.equal(s1.teacher, 'Patil');
  assert.equal(s1.room, '301');

  assert.equal(s3.slot, 11);
  assert.equal(s3.room, '302');
  assert.equal(s3.teacher, 'Deshmukh', 'Deshmukh has load 0 vs Joshi load 1');
});

// Case 2: Second disruption "Lab 2 PCs are down today" keeps Patil fix intact
runStep('Case 2: Accumulated disruption moves DBMS Lab to 12-1 Lab 1 with Kulkarni', () => {
  const first = runMessage('Patil sir is on leave after 11', undefined, [], 'd1');
  const second = runMessage(
    'Lab 2 PCs are down today',
    first.resolution.sessions,
    first.resolution.disruptions,
    'd2',
  );

  assert.equal(second.resolution.validation.valid, true);
  assert.equal(second.resolution.unresolvedCount, 0);

  const s2 = second.resolution.sessions.find((s) => s.id === 's2')!;
  const s3 = second.resolution.sessions.find((s) => s.id === 's3')!;

  assert.equal(s2.slot, 12);
  assert.equal(s2.room, 'Lab 1');
  assert.equal(s2.teacher, 'Kulkarni');
  assert.equal(s2.cancelled, false);

  assert.equal(s3.slot, 11);
  assert.equal(s3.teacher, 'Deshmukh');
  assert.equal(s3.room, '302');
});

// Case 3: Earlier fix invalidated by second message is detected, reported, and repaired
runStep('Case 3: Earlier fix broken by second disruption is detected and repaired', () => {
  const first = runMessage('Patil sir is on leave after 11', undefined, [], 'd1');
  const second = runMessage(
    'Deshmukh sir is absent today',
    first.resolution.sessions,
    first.resolution.disruptions,
    'd2',
  );

  assert.equal(second.resolution.validation.valid, true);
  assert.equal(second.resolution.unresolvedCount, 0);
  assert.equal(second.resolution.invalidatedEarlierFixes.length, 1);
  assert.match(
    second.resolution.invalidatedEarlierFixes[0],
    /Earlier fix for SY-B DSA is no longer valid because/i,
  );

  const s3 = second.resolution.sessions.find((s) => s.id === 's3')!;
  assert.equal(s3.teacher, 'Joshi');
  assert.equal(s3.slot, 11);
  assert.equal(s3.room, '302');
});

// Case 4: No-solution case names the class, marks cancelled, invents nothing
runStep('Case 4: Unsolvable disruption marks session cancelled and invents nothing', () => {
  let state = createInitialSessions(config);
  let disruptions: ReturnType<typeof createDisruptionsFromParse> = [];

  for (const [idx, msg] of [
    'Joshi is absent today',
    'Deshmukh is absent after 11',
    'Kulkarni is absent after 11',
  ].entries()) {
    const res = runMessage(msg, state, disruptions, `n${idx}`);
    state = res.resolution.sessions;
    disruptions = res.resolution.disruptions;
  }

  const finalCheck = validateTimetable(state, disruptions, config);
  assert.equal(finalCheck.valid, true, 'Active sessions must still have zero clashes');

  const s4 = state.find((s) => s.id === 's4')!;
  assert.equal(s4.cancelled, true, 'SY-B Maths must be marked cancelled');
  assert.ok(config.teachers.includes(s4.teacher), 'Never invent a faculty member');
  assert.ok(Object.keys(config.rooms).includes(s4.room), 'Never invent a room');

  // Also test Lab 1 + Lab 2 down
  const lab1 = runMessage('Lab 1 is down today', undefined, [], 'l1');
  const lab2 = runMessage(
    'Lab 2 is down today',
    lab1.resolution.sessions,
    lab1.resolution.disruptions,
    'l2',
  );
  const s2 = lab2.resolution.sessions.find((s) => s.id === 's2')!;
  assert.equal(s2.cancelled, true);
  assert.match(lab2.resolution.studentNotice, /SY-A/i);
  assert.match(lab2.resolution.studentNotice, /CANCELLED/i);
  assert.equal(lab2.resolution.validation.valid, true);
});

// Case 5: Unclear messages return clarifying questions
runStep('Case 5: Unclear & missing-time messages return clarifying questions', () => {
  const r1 = parseDisruptionMessage('something is wrong', config);
  assert.equal(r1.ok, false);
  assert.ok(r1.question.length > 10);

  const r2 = parseDisruptionMessage('Patil is absent', config);
  assert.equal(r2.ok, false);
  assert.match(r2.question, /time|slot/i);

  const r3 = parseDisruptionMessage('Sharma sir is absent today', config);
  assert.equal(r3.ok, false);
  assert.match(r3.question, /faculty|room/i);

  const r4 = parseDisruptionMessage('Room 302 needed for exam at 11', config);
  assert.equal(r4.ok, true);
  assert.equal(r4.entities[0].name, '302');
  assert.equal(r4.fromSlot, 11);
  assert.equal(r4.toSlot, 11);

  const r5 = parseDisruptionMessage('Joshi not available till 12', config);
  assert.equal(r5.ok, true);
  assert.equal(r5.entities[0].name, 'Joshi');
  assert.equal(r5.fromSlot, 10);
  assert.equal(r5.toSlot, 11);
});

// Case 6: Randomized property test (250 trials)
runStep('Case 6: Property test (250 random multi-disruption sequences)', () => {
  const resources = [
    ...config.teachers.map((name) => ({ name, type: 'teacher' as const })),
    ...Object.keys(config.rooms).map((name) => ({ name, type: 'room' as const })),
  ];
  const slotIds = config.slots.map((s) => s.id);

  // Deterministic PRNG (Mulberry32) so test runs are reproducible
  let seed = 20261222;
  const rand = () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  for (let trial = 0; trial < 250; trial++) {
    let sessions = createInitialSessions(config);
    let disruptions: ReturnType<typeof createDisruptionsFromParse> = [];
    const steps = 1 + Math.floor(rand() * 4);

    for (let step = 0; step < steps; step++) {
      const res = resources[Math.floor(rand() * resources.length)];
      const sA = slotIds[Math.floor(rand() * slotIds.length)];
      const sB = slotIds[Math.floor(rand() * slotIds.length)];
      const fromSlot = Math.min(sA, sB);
      const toSlot = Math.max(sA, sB);

      const newDisruption = [
        {
          id: `p-${trial}-${step}`,
          name: res.name,
          type: res.type,
          fromSlot,
          toSlot,
          sourceMessage: `random ${res.name} ${fromSlot}-${toSlot}`,
        },
      ];

      const result = applyDisruptions(sessions, disruptions, newDisruption, config);
      sessions = result.sessions;
      disruptions = result.disruptions;

      assert.equal(
        result.validation.valid,
        true,
        `Trial ${trial} step ${step} failed validation: ${JSON.stringify(
          result.validation.issues,
        )}`,
      );
      for (const s of sessions) {
        if (s.cancelled) continue;
        assert.ok(config.teachers.includes(s.teacher));
        assert.ok(Object.prototype.hasOwnProperty.call(config.rooms, s.room));
      }
    }
  }
});

console.log('\nAll ClassRescue unit and property tests passed.');
