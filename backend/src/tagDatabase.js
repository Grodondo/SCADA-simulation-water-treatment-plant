/**
 * tagDatabase.js
 * ──────────────────────────────────────────────────────────────────────────────
 * Defines every I/O point (tag) in the Water Treatment Plant.
 * Naming follows ISA-5.1 instrumentation standards:
 *   FIT  = Flow Indicating Transmitter
 *   LIT  = Level Indicating Transmitter
 *   PIT  = Pressure Indicating Transmitter
 *   AIT  = Analyzer Indicating Transmitter
 *   PDT  = Pressure Differential Transmitter
 *   PMP  = Pump
 *   VLV  = Valve
 *   DOS  = Dosing Pump
 *
 * Area numbering:
 *   100-series → Intake
 *   200-series → Chemical Treatment
 *   300-series → Sedimentation & Filtration
 *   400-series → Clear Well & Distribution
 */

const TAG_TYPE = {
  ANALOG_IN:    'ANALOG_IN',     // Sensor / transmitter (read-only from field)
  ANALOG_OUT:   'ANALOG_OUT',    // Setpoint / control output (writable)
  DISCRETE_IN:  'DISCRETE_IN',   // Digital input  (status feedback)
  DISCRETE_OUT: 'DISCRETE_OUT',  // Digital output (command, writable)
};

const AREA = {
  INTAKE:          '100 - Intake',
  TREATMENT:       '200 - Chemical Treatment',
  SEDIMENTATION:   '300 - Sedimentation & Filtration',
  CLEARWELL:       '400 - Clear Well & Distribution',
};

const ALARM_PRIORITY = {
  HIGH:   'HIGH',    // Process safety / equipment protection
  MEDIUM: 'MEDIUM',  // Operational — process deviation
  LOW:    'LOW',     // Advisory
};

/**
 * Tag descriptor schema:
 * {
 *   id          : string       — Unique ISA tag identifier
 *   description : string       — Human-readable description
 *   area        : AREA.*       — Plant area
 *   type        : TAG_TYPE.*
 *   unit        : string       — Engineering unit
 *   initialValue: number       — Simulation starting value
 *
 *   // Analog alarm limits (null = no limit defined)
 *   hihi        : number|null  — High-High (PRIORITY: HIGH)
 *   hi          : number|null  — High       (PRIORITY: MEDIUM)
 *   lo          : number|null  — Low        (PRIORITY: MEDIUM)
 *   lolo        : number|null  — Low-Low    (PRIORITY: HIGH)
 *   alarmDeadband: number      — Hysteresis band for alarm reset
 *
 *   // Analog I/O range
 *   min         : number|null
 *   max         : number|null
 *
 *   // Discrete states (for DISCRETE_* types)
 *   states      : string[]|null — State label array indexed by value
 * }
 */
const TAGS = {

  // ═══════════════════════════════════════════════════════════════════════════
  // AREA 100 — INTAKE
  // ═══════════════════════════════════════════════════════════════════════════

  'FIT-101': {
    id: 'FIT-101', description: 'Raw Water Intake Flow',
    area: AREA.INTAKE, type: TAG_TYPE.ANALOG_IN, unit: 'L/min',
    initialValue: 820,
    hihi: 1150, hi: 1000, lo: 200, lolo: 100, alarmDeadband: 20,
    min: 0, max: 1500, states: null,
  },
  'LIT-101': {
    id: 'LIT-101', description: 'Intake Wet Well Level',
    area: AREA.INTAKE, type: TAG_TYPE.ANALOG_IN, unit: '%',
    initialValue: 65,
    hihi: 92, hi: 80, lo: 20, lolo: 10, alarmDeadband: 2,
    min: 0, max: 100, states: null,
  },
  'PMP-101': {
    id: 'PMP-101', description: 'Raw Water Pump 1',
    area: AREA.INTAKE, type: TAG_TYPE.DISCRETE_OUT, unit: '',
    initialValue: 1,
    hihi: null, hi: null, lo: null, lolo: null, alarmDeadband: 0,
    min: 0, max: 2, states: ['STOPPED', 'RUNNING', 'FAULT'],
  },
  'PMP-102': {
    id: 'PMP-102', description: 'Raw Water Pump 2',
    area: AREA.INTAKE, type: TAG_TYPE.DISCRETE_OUT, unit: '',
    initialValue: 0,
    hihi: null, hi: null, lo: null, lolo: null, alarmDeadband: 0,
    min: 0, max: 2, states: ['STOPPED', 'RUNNING', 'FAULT'],
  },
  'VLV-101': {
    id: 'VLV-101', description: 'Intake Modulating Valve',
    area: AREA.INTAKE, type: TAG_TYPE.ANALOG_OUT, unit: '%',
    initialValue: 75,
    hihi: null, hi: null, lo: null, lolo: null, alarmDeadband: 0,
    min: 0, max: 100, states: null,
  },
  'ZSO-101': {
    id: 'ZSO-101', description: 'Intake Valve Open Status',
    area: AREA.INTAKE, type: TAG_TYPE.DISCRETE_IN, unit: '',
    initialValue: 1,
    hihi: null, hi: null, lo: null, lolo: null, alarmDeadband: 0,
    min: 0, max: 1, states: ['CLOSED', 'OPEN'],
  },

  // ═══════════════════════════════════════════════════════════════════════════
  // AREA 200 — CHEMICAL TREATMENT
  // ═══════════════════════════════════════════════════════════════════════════

  'AIT-201': {
    id: 'AIT-201', description: 'Raw Water pH',
    area: AREA.TREATMENT, type: TAG_TYPE.ANALOG_IN, unit: 'pH',
    initialValue: 7.2,
    hihi: 8.5, hi: 8.0, lo: 6.5, lolo: 6.0, alarmDeadband: 0.1,
    min: 0, max: 14, states: null,
  },
  'AIT-202': {
    id: 'AIT-202', description: 'Raw Water Turbidity',
    area: AREA.TREATMENT, type: TAG_TYPE.ANALOG_IN, unit: 'NTU',
    initialValue: 12,
    hihi: 100, hi: 50, lo: null, lolo: null, alarmDeadband: 5,
    min: 0, max: 200, states: null,
  },
  'AIT-203': {
    id: 'AIT-203', description: 'Post-Coagulation pH',
    area: AREA.TREATMENT, type: TAG_TYPE.ANALOG_IN, unit: 'pH',
    initialValue: 7.0,
    hihi: 8.5, hi: 8.0, lo: 6.5, lolo: 6.0, alarmDeadband: 0.1,
    min: 0, max: 14, states: null,
  },
  'DOS-201': {
    id: 'DOS-201', description: 'Coagulant (Alum) Dosing Rate',
    area: AREA.TREATMENT, type: TAG_TYPE.ANALOG_OUT, unit: 'mL/min',
    initialValue: 45,
    hihi: null, hi: null, lo: null, lolo: null, alarmDeadband: 0,
    min: 0, max: 200, states: null,
  },
  'DOS-202': {
    id: 'DOS-202', description: 'Chlorine Dosing Rate',
    area: AREA.TREATMENT, type: TAG_TYPE.ANALOG_OUT, unit: 'mL/min',
    initialValue: 30,
    hihi: null, hi: null, lo: null, lolo: null, alarmDeadband: 0,
    min: 0, max: 150, states: null,
  },
  'PMP-201': {
    id: 'PMP-201', description: 'Coagulant Dosing Pump',
    area: AREA.TREATMENT, type: TAG_TYPE.DISCRETE_OUT, unit: '',
    initialValue: 1,
    hihi: null, hi: null, lo: null, lolo: null, alarmDeadband: 0,
    min: 0, max: 2, states: ['STOPPED', 'RUNNING', 'FAULT'],
  },
  'PMP-202': {
    id: 'PMP-202', description: 'Chlorine Dosing Pump',
    area: AREA.TREATMENT, type: TAG_TYPE.DISCRETE_OUT, unit: '',
    initialValue: 1,
    hihi: null, hi: null, lo: null, lolo: null, alarmDeadband: 0,
    min: 0, max: 2, states: ['STOPPED', 'RUNNING', 'FAULT'],
  },

  // ═══════════════════════════════════════════════════════════════════════════
  // AREA 300 — SEDIMENTATION & FILTRATION
  // ═══════════════════════════════════════════════════════════════════════════

  'LIT-301': {
    id: 'LIT-301', description: 'Sedimentation Tank Level',
    area: AREA.SEDIMENTATION, type: TAG_TYPE.ANALOG_IN, unit: '%',
    initialValue: 55,
    hihi: 95, hi: 85, lo: 15, lolo: 5, alarmDeadband: 2,
    min: 0, max: 100, states: null,
  },
  'FIT-301': {
    id: 'FIT-301', description: 'Filter Inlet Flow',
    area: AREA.SEDIMENTATION, type: TAG_TYPE.ANALOG_IN, unit: 'L/min',
    initialValue: 800,
    hihi: 1100, hi: 950, lo: 150, lolo: 50, alarmDeadband: 20,
    min: 0, max: 1500, states: null,
  },
  'PDT-301': {
    id: 'PDT-301', description: 'Filter Differential Pressure',
    area: AREA.SEDIMENTATION, type: TAG_TYPE.ANALOG_IN, unit: 'kPa',
    initialValue: 18,
    hihi: 80, hi: 60, lo: null, lolo: null, alarmDeadband: 3,
    min: 0, max: 100, states: null,
  },
  'VLV-301': {
    id: 'VLV-301', description: 'Filter Backwash Valve',
    area: AREA.SEDIMENTATION, type: TAG_TYPE.DISCRETE_OUT, unit: '',
    initialValue: 0,
    hihi: null, hi: null, lo: null, lolo: null, alarmDeadband: 0,
    min: 0, max: 1, states: ['CLOSED', 'OPEN'],
  },
  'AIT-301': {
    id: 'AIT-301', description: 'Settled Water Turbidity',
    area: AREA.SEDIMENTATION, type: TAG_TYPE.ANALOG_IN, unit: 'NTU',
    initialValue: 3.5,
    hihi: 15, hi: 8, lo: null, lolo: null, alarmDeadband: 1,
    min: 0, max: 50, states: null,
  },

  // ═══════════════════════════════════════════════════════════════════════════
  // AREA 400 — CLEAR WELL & DISTRIBUTION
  // ═══════════════════════════════════════════════════════════════════════════

  'LIT-401': {
    id: 'LIT-401', description: 'Clear Well Level',
    area: AREA.CLEARWELL, type: TAG_TYPE.ANALOG_IN, unit: '%',
    initialValue: 72,
    hihi: 95, hi: 88, lo: 25, lolo: 15, alarmDeadband: 2,
    min: 0, max: 100, states: null,
  },
  'FIT-401': {
    id: 'FIT-401', description: 'Distribution Flow',
    area: AREA.CLEARWELL, type: TAG_TYPE.ANALOG_IN, unit: 'L/min',
    initialValue: 920,
    hihi: 1500, hi: 1200, lo: 100, lolo: 50, alarmDeadband: 30,
    min: 0, max: 2000, states: null,
  },
  'PIT-401': {
    id: 'PIT-401', description: 'Distribution Header Pressure',
    area: AREA.CLEARWELL, type: TAG_TYPE.ANALOG_IN, unit: 'bar',
    initialValue: 3.8,
    hihi: 6.0, hi: 5.5, lo: 2.0, lolo: 1.5, alarmDeadband: 0.1,
    min: 0, max: 10, states: null,
  },
  'AIT-401': {
    id: 'AIT-401', description: 'Residual Chlorine',
    area: AREA.CLEARWELL, type: TAG_TYPE.ANALOG_IN, unit: 'mg/L',
    initialValue: 0.8,
    hihi: 4.0, hi: 3.0, lo: 0.2, lolo: 0.1, alarmDeadband: 0.05,
    min: 0, max: 5, states: null,
  },
  'PMP-401': {
    id: 'PMP-401', description: 'Distribution Pump 1',
    area: AREA.CLEARWELL, type: TAG_TYPE.DISCRETE_OUT, unit: '',
    initialValue: 1,
    hihi: null, hi: null, lo: null, lolo: null, alarmDeadband: 0,
    min: 0, max: 2, states: ['STOPPED', 'RUNNING', 'FAULT'],
  },
  'PMP-402': {
    id: 'PMP-402', description: 'Distribution Pump 2',
    area: AREA.CLEARWELL, type: TAG_TYPE.DISCRETE_OUT, unit: '',
    initialValue: 0,
    hihi: null, hi: null, lo: null, lolo: null, alarmDeadband: 0,
    min: 0, max: 2, states: ['STOPPED', 'RUNNING', 'FAULT'],
  },
  'VLV-401': {
    id: 'VLV-401', description: 'Distribution Control Valve',
    area: AREA.CLEARWELL, type: TAG_TYPE.ANALOG_OUT, unit: '%',
    initialValue: 80,
    hihi: null, hi: null, lo: null, lolo: null, alarmDeadband: 0,
    min: 0, max: 100, states: null,
  },
};

/**
 * Returns a deep copy of the tag catalog with live `value` fields
 * initialised to `initialValue` so the simulator can mutate them freely.
 */
function buildLiveTagMap() {
  const live = {};
  for (const [id, def] of Object.entries(TAGS)) {
    live[id] = { ...def, value: def.initialValue, quality: 'GOOD' };
  }
  return live;
}

module.exports = { TAGS, TAG_TYPE, AREA, ALARM_PRIORITY, buildLiveTagMap };
