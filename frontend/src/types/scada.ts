/**
 * scada.ts — Core TypeScript types for the SCADA HMI
 * These mirror the tag schema defined in backend/src/tagDatabase.js
 */

// ── Tag types ──────────────────────────────────────────────────────────────

export type TagType =
  | 'ANALOG_IN'
  | 'ANALOG_OUT'
  | 'DISCRETE_IN'
  | 'DISCRETE_OUT';

export interface TagDefinition {
  id:          string;
  description: string;
  area:        string;
  type:        TagType;
  unit:        string;
  value:       number;
  quality:     'GOOD' | 'BAD' | 'UNCERTAIN';
  states:      string[] | null;   // For discrete tags: state labels by index
  min:         number | null;
  max:         number | null;
  hihi:        number | null;
  hi:          number | null;
  lo:          number | null;
  lolo:        number | null;
}

export interface TagSnapshot {
  [tagId: string]: { value: number; quality: 'GOOD' | 'BAD' | 'UNCERTAIN' };
}

// ── Alarm types ────────────────────────────────────────────────────────────

export type AlarmPriority = 'HIGH' | 'MEDIUM' | 'LOW';
export type AlarmState =
  | 'ACTIVE_UNACKED'
  | 'ACTIVE_ACKED'
  | 'RETURNED_UNACKED'
  | 'NORMAL';

export type LimitType = 'HIHI' | 'HI' | 'LO' | 'LOLO';

export interface ActiveAlarm {
  id:           string;
  key:          string;
  tagId:        string;
  tagDesc:      string;
  area:         string;
  limitType:    LimitType;
  priority:     AlarmPriority;
  limitValue:   number;
  triggerValue: number;
  unit:         string;
  message:      string;
  state:        AlarmState;
  raisedAt:     number;    // Unix epoch ms
  ackedAt:      number | null;
  clearedAt:    number | null;
}

export interface AlarmHistoryEntry {
  id:        string;
  alarmId:   string;
  tagId:     string;
  message:   string;
  priority:  AlarmPriority;
  area:      string;
  event:     string;   // 'RAISED' | 'ACKNOWLEDGED' | 'CLEARED' | 'NORMALISED' …
  timestamp: number;
}

// ── WebSocket message types ────────────────────────────────────────────────

export interface WsUpdateMessage {
  type:   'update';
  ts:     number;
  tags:   TagSnapshot;
  alarms: { active: ActiveAlarm[]; unackedCount: number };
}

export interface WsSnapshotMessage {
  type:   'snapshot';
  ts:     number;
  tags:   TagSnapshot;
  alarms: {
    active:       ActiveAlarm[];
    history:      AlarmHistoryEntry[];
    unackedCount: number;
  };
}

export interface WsAlarmUpdateMessage {
  type:         'alarmUpdate';
  active:       ActiveAlarm[];
  history:      AlarmHistoryEntry[];
  unackedCount: number;
}

export interface WsHistoryDataMessage {
  type: 'historyData';
  tags: string[];
  data: Array<Record<string, number>>; // { ts: number, [tagId]: value }
}

export type WsIncomingMessage =
  | WsUpdateMessage
  | WsSnapshotMessage
  | WsAlarmUpdateMessage
  | WsHistoryDataMessage;

// ── UI helper types ────────────────────────────────────────────────────────

export type PlantStatus = 'RUNNING' | 'DEGRADED' | 'FAULT' | 'SHUTDOWN';

export interface EquipmentControlTarget {
  tagId:       string;
  description: string;
  type:        TagType;
  value:       number;
  states:      string[] | null;
  min:         number | null;
  max:         number | null;
  unit:        string;
}
