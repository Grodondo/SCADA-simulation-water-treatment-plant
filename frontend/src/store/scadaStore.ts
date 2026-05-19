/**
 * scadaStore.ts
 * Zustand store — single source of truth for all live SCADA data in the HMI.
 */

import { create } from 'zustand';
import type {
  TagDefinition,
  TagSnapshot,
  ActiveAlarm,
  AlarmHistoryEntry,
  PlantStatus,
} from '../types/scada';

interface ScadaState {
  // Connection
  connected:    boolean;
  connecting:   boolean;
  lastUpdate:   number | null;

  // Tag catalog (loaded once on connect, then values updated live)
  tagCatalog:   Record<string, TagDefinition>;

  // Live tag snapshot (updated every second)
  tagValues:    TagSnapshot;

  // Alarms
  activeAlarms: ActiveAlarm[];
  alarmHistory: AlarmHistoryEntry[];
  unackedCount: number;

  // Derived plant status
  plantStatus:  PlantStatus;

  // WS actions (registered by useWebSocket, used by components)
  sendCommand:      (tagId: string, value: number) => void;
  acknowledgeAlarm: (alarmId: string) => void;
  requestHistory:   (tags: string[], startTs: number, endTs: number) => void;

  // ── Actions ──────────────────────────────────────────────────────────────
  setConnected:       (v: boolean) => void;
  setConnecting:      (v: boolean) => void;
  setTagCatalog:      (catalog: TagDefinition[]) => void;
  applyTagSnapshot:   (snap: TagSnapshot, ts: number) => void;
  applyAlarmUpdate:   (active: ActiveAlarm[], history?: AlarmHistoryEntry[], count?: number) => void;
  registerWsActions:  (send: (t: string, v: number) => void,
                       ack: (id: string) => void,
                       hist: (tags: string[], s: number, e: number) => void) => void;
  getTagValue:        (tagId: string) => number;
  getTagDef:          (tagId: string) => TagDefinition | undefined;
}

/** Derive overall plant status from active alarms and pump states */
function deriveStatus(
  alarms: ActiveAlarm[],
  values: TagSnapshot
): PlantStatus {
  const hasFaultAlarm  = alarms.some(a => a.priority === 'HIGH' && a.state === 'ACTIVE_UNACKED');
  const hasMedAlarm    = alarms.some(a => a.priority === 'MEDIUM');
  const pmp101Running  = (values['PMP-101']?.value ?? 0) === 1;
  const pmp401Running  = (values['PMP-401']?.value ?? 0) === 1;

  if (hasFaultAlarm) return 'FAULT';
  if (!pmp101Running && !pmp401Running) return 'SHUTDOWN';
  if (hasMedAlarm) return 'DEGRADED';
  return 'RUNNING';
}

export const useScadaStore = create<ScadaState>((set, get) => ({
  connected:    false,
  connecting:   false,
  lastUpdate:   null,
  tagCatalog:   {},
  tagValues:    {},
  activeAlarms: [],
  alarmHistory: [],
  unackedCount: 0,
  plantStatus:  'SHUTDOWN',

  // Default no-ops until WebSocket registers real implementations
  sendCommand:      () => { console.warn('WS not ready'); },
  acknowledgeAlarm: () => { console.warn('WS not ready'); },
  requestHistory:   () => { console.warn('WS not ready'); },

  registerWsActions: (send, ack, hist) => set({ sendCommand: send, acknowledgeAlarm: ack, requestHistory: hist }),

  setConnected:  (v) => set({ connected: v, connecting: false }),
  setConnecting: (v) => set({ connecting: v }),

  setTagCatalog: (catalog) => {
    const map: Record<string, TagDefinition> = {};
    for (const t of catalog) map[t.id] = t;
    set({ tagCatalog: map });
  },

  applyTagSnapshot: (snap, ts) => {
    // Merge live values into the tag catalog copies
    set((state) => {
      const updated: Record<string, TagDefinition> = {};
      for (const [id, def] of Object.entries(state.tagCatalog)) {
        const live = snap[id];
        updated[id] = live
          ? { ...def, value: live.value, quality: live.quality }
          : def;
      }
      return {
        tagCatalog: updated,
        tagValues:  snap,
        lastUpdate: ts,
        plantStatus: deriveStatus(state.activeAlarms, snap),
      };
    });
  },

  applyAlarmUpdate: (active, history, count) =>
    set((state) => ({
      activeAlarms: active,
      alarmHistory: history ?? state.alarmHistory,
      unackedCount: count  ?? active.filter(a => a.state === 'ACTIVE_UNACKED').length,
      plantStatus:  deriveStatus(active, state.tagValues),
    })),

  getTagValue: (tagId) => get().tagValues[tagId]?.value ?? get().tagCatalog[tagId]?.value ?? 0,
  getTagDef:   (tagId) => get().tagCatalog[tagId],
}));
