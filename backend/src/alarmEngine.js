/**
 * alarmEngine.js
 * ──────────────────────────────────────────────────────────────────────────────
 * Evaluates every analog tag against its configured alarm limits on every
 * simulator tick.  Manages the full alarm lifecycle:
 *
 *   NORMAL → ACTIVE_UNACKED → ACTIVE_ACKED → NORMAL (once value returns)
 *
 * Features:
 *   • HIHI / HI / LO / LOLO limits with configurable dead-band (hysteresis)
 *   • Alarm priority classification (HIGH / MEDIUM)
 *   • Alarm acknowledgement (operator action)
 *   • Persistent alarm history (ring-buffer, last 500 events)
 *   • Alarm shelving (suppress noisy alarms for a configurable duration)
 */

const { v4: uuidv4 } = require('uuid');
const { ALARM_PRIORITY } = require('./tagDatabase');

const ALARM_STATE = {
  ACTIVE_UNACKED: 'ACTIVE_UNACKED',
  ACTIVE_ACKED:   'ACTIVE_ACKED',
  RETURNED_UNACKED: 'RETURNED_UNACKED', // value normal but not yet acked
  NORMAL:         'NORMAL',
};

const LIMIT_TYPE = {
  HIHI: 'HIHI',
  HI:   'HI',
  LO:   'LO',
  LOLO: 'LOLO',
};

const HISTORY_MAX = 500;

class AlarmEngine {
  constructor(liveTags) {
    this.tags     = liveTags;
    this.active   = new Map();  // alarmId → AlarmRecord
    this.history  = [];         // AlarmHistoryEntry[]
    this.shelved  = new Map();  // tagId+limitType → unshelve-at timestamp
    this.listeners = [];
  }

  // ── Public API ─────────────────────────────────────────────────────────────

  onAlarmUpdate(fn) {
    this.listeners.push(fn);
  }

  /**
   * Called once per simulator tick.  Evaluates all tags and fires / clears alarms.
   */
  evaluate() {
    let changed = false;

    for (const tag of Object.values(this.tags)) {
      if (tag.type !== 'ANALOG_IN' && tag.type !== 'ANALOG_OUT') continue;

      const limits = [
        { type: LIMIT_TYPE.HIHI, limit: tag.hihi,  priority: ALARM_PRIORITY.HIGH,   cond: v => v >= tag.hihi  },
        { type: LIMIT_TYPE.HI,   limit: tag.hi,    priority: ALARM_PRIORITY.MEDIUM, cond: v => v >= tag.hi    },
        { type: LIMIT_TYPE.LO,   limit: tag.lo,    priority: ALARM_PRIORITY.MEDIUM, cond: v => v <= tag.lo    },
        { type: LIMIT_TYPE.LOLO, limit: tag.lolo,  priority: ALARM_PRIORITY.HIGH,   cond: v => v <= tag.lolo  },
      ];

      for (const { type, limit, priority, cond } of limits) {
        if (limit === null) continue;

        const key     = `${tag.id}::${type}`;
        const shelveEnd = this.shelved.get(key);
        if (shelveEnd && Date.now() < shelveEnd) continue; // shelved

        const inAlarm   = cond(tag.value);
        const deadband  = tag.alarmDeadband ?? 0;
        const existingId = this._findActiveId(key);

        if (inAlarm && !existingId) {
          // New alarm
          const record = this._createAlarm(tag, type, priority, limit);
          this.active.set(record.id, record);
          this._logHistory(record, 'RAISED');
          changed = true;
        } else if (!inAlarm && existingId) {
          // Check if value has cleared the deadband
          const cleared = type === LIMIT_TYPE.HIHI || type === LIMIT_TYPE.HI
            ? tag.value < limit - deadband
            : tag.value > limit + deadband;

          if (cleared) {
            const record = this.active.get(existingId);
            if (record.state === ALARM_STATE.ACTIVE_UNACKED) {
              record.state      = ALARM_STATE.RETURNED_UNACKED;
              record.clearedAt  = Date.now();
              this._logHistory(record, 'CLEARED');
            } else {
              // Acked & cleared — remove from active
              this._logHistory(record, 'NORMALISED');
              this.active.delete(existingId);
            }
            changed = true;
          }
        }
      }
    }

    if (changed) this._notify();
    return this.getActiveAlarms();
  }

  /**
   * Acknowledge one or all active alarms.
   * @param {string|'ALL'} alarmId
   */
  acknowledge(alarmId) {
    let changed = false;
    if (alarmId === 'ALL') {
      for (const record of this.active.values()) {
        if (record.state === ALARM_STATE.ACTIVE_UNACKED ||
            record.state === ALARM_STATE.RETURNED_UNACKED) {
          this._ackRecord(record);
          changed = true;
        }
      }
    } else {
      const record = this.active.get(alarmId);
      if (record) { this._ackRecord(record); changed = true; }
    }
    if (changed) this._notify();
    return changed;
  }

  /**
   * Shelve an alarm for `minutes` minutes (suppress from active list).
   */
  shelve(tagId, limitType, minutes = 30) {
    const key = `${tagId}::${limitType}`;
    this.shelved.set(key, Date.now() + minutes * 60_000);
    console.log(`[Alarms] Shelved ${key} for ${minutes} min`);
  }

  getActiveAlarms() {
    return Array.from(this.active.values())
      .sort((a, b) => this._priorityWeight(b.priority) - this._priorityWeight(a.priority)
                    || a.raisedAt - b.raisedAt);
  }

  getHistory(limit = 100) {
    return this.history.slice(-limit).reverse();
  }

  getUnackedCount() {
    return Array.from(this.active.values())
      .filter(r => r.state === ALARM_STATE.ACTIVE_UNACKED).length;
  }

  // ── Internal helpers ───────────────────────────────────────────────────────

  _createAlarm(tag, limitType, priority, limitValue) {
    return {
      id:         uuidv4(),
      key:        `${tag.id}::${limitType}`,
      tagId:      tag.id,
      tagDesc:    tag.description,
      area:       tag.area,
      limitType,
      priority,
      limitValue,
      triggerValue: parseFloat(tag.value.toFixed(3)),
      unit:       tag.unit,
      message:    this._buildMessage(tag, limitType, limitValue),
      state:      ALARM_STATE.ACTIVE_UNACKED,
      raisedAt:   Date.now(),
      ackedAt:    null,
      clearedAt:  null,
    };
  }

  _buildMessage(tag, limitType, limitValue) {
    const dir = (limitType === LIMIT_TYPE.HIHI || limitType === LIMIT_TYPE.HI)
      ? 'HIGH' : 'LOW';
    const severity = (limitType === LIMIT_TYPE.HIHI || limitType === LIMIT_TYPE.LOLO)
      ? 'HIHI' : limitType;
    return `${tag.id} ${tag.description} — ${severity} ${dir} (${limitValue} ${tag.unit})`;
  }

  _findActiveId(key) {
    for (const [id, rec] of this.active.entries()) {
      if (rec.key === key &&
          (rec.state === ALARM_STATE.ACTIVE_UNACKED ||
           rec.state === ALARM_STATE.ACTIVE_ACKED)) {
        return id;
      }
    }
    return null;
  }

  _ackRecord(record) {
    if (record.state === ALARM_STATE.RETURNED_UNACKED) {
      this._logHistory(record, 'ACKNOWLEDGED & NORMALISED');
      this.active.delete(record.id);
    } else {
      record.state  = ALARM_STATE.ACTIVE_ACKED;
      record.ackedAt = Date.now();
      this._logHistory(record, 'ACKNOWLEDGED');
    }
  }

  _logHistory(record, event) {
    this.history.push({
      id:       uuidv4(),
      alarmId:  record.id,
      tagId:    record.tagId,
      message:  record.message,
      priority: record.priority,
      area:     record.area,
      event,
      timestamp: Date.now(),
    });
    if (this.history.length > HISTORY_MAX) this.history.shift();
  }

  _priorityWeight(priority) {
    return { HIGH: 3, MEDIUM: 2, LOW: 1 }[priority] ?? 0;
  }

  _notify() {
    const payload = {
      active:       this.getActiveAlarms(),
      history:      this.getHistory(50),
      unackedCount: this.getUnackedCount(),
    };
    this.listeners.forEach(fn => fn(payload));
  }
}

module.exports = { AlarmEngine, ALARM_STATE, LIMIT_TYPE };
