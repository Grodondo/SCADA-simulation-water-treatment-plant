/**
 * AlarmsPage.tsx
 * Full alarm management screen — ISA-18.2 compliant workflow.
 *
 * Features:
 *   • Active alarms table with priority-based colouring
 *   • Unacked alarms flash to demand operator attention
 *   • Per-alarm acknowledge button + "Acknowledge All"
 *   • Alarm history log with event type and timestamp
 *   • Filter by priority / area / state
 */

import { useState } from 'react';
import { Bell, BellOff, Filter, Clock, CheckCheck } from 'lucide-react';
import { useScadaStore } from '../../store/scadaStore';
import type { ActiveAlarm, AlarmHistoryEntry, AlarmPriority } from '../../types/scada';

function priorityBadge(priority: AlarmPriority, state: string) {
  const isFlashing = state === 'ACTIVE_UNACKED';
  const config = {
    HIGH:   { cls: 'alarm-high',   label: 'HIGH' },
    MEDIUM: { cls: 'alarm-medium', label: 'MED'  },
    LOW:    { cls: 'alarm-low',    label: 'LOW'   },
  }[priority] ?? { cls: '', label: priority };
  return (
    <span className={`status-chip text-xs ${config.cls} ${isFlashing ? 'alarm-flash' : ''}`}>
      {config.label}
    </span>
  );
}

function stateChip(state: string) {
  const config: Record<string, { color: string; label: string }> = {
    ACTIVE_UNACKED:    { color: '#fca5a5', label: 'UNACKED'  },
    ACTIVE_ACKED:      { color: '#fcd34d', label: 'ACKED'    },
    RETURNED_UNACKED:  { color: '#93c5fd', label: 'RETURNED' },
    NORMAL:            { color: '#10b981', label: 'NORMAL'   },
  };
  const c = config[state] ?? { color: '#94a3b8', label: state };
  return (
    <span className="text-xs font-mono font-semibold" style={{ color: c.color }}>
      {c.label}
    </span>
  );
}

function fmtTime(ts: number) {
  return new Date(ts).toLocaleString([], {
    month: '2-digit', day: '2-digit',
    hour: '2-digit',  minute: '2-digit', second: '2-digit',
  });
}

// ── Active Alarms Table ────────────────────────────────────────────────────

function ActiveAlarmRow({ alarm, onAck }: { alarm: ActiveAlarm; onAck: () => void }) {
  return (
    <tr
      className="border-b transition-colors hover:bg-white/3"
      style={{
        borderColor: 'var(--border)',
        background: alarm.state === 'ACTIVE_UNACKED'
          ? (alarm.priority === 'HIGH' ? 'rgba(239,68,68,0.05)' : 'rgba(245,158,11,0.04)')
          : 'transparent',
      }}
    >
      <td className="px-3 py-2">{priorityBadge(alarm.priority, alarm.state)}</td>
      <td className="px-3 py-2 text-xs font-mono font-semibold" style={{ color: '#e2e8f0' }}>
        {alarm.tagId}
      </td>
      <td className="px-3 py-2 text-xs" style={{ color: 'var(--text-secondary)' }}>
        {alarm.message}
      </td>
      <td className="px-3 py-2 text-xs font-mono" style={{ color: '#22d3ee' }}>
        {alarm.triggerValue.toFixed(2)} {alarm.unit}
      </td>
      <td className="px-3 py-2">{stateChip(alarm.state)}</td>
      <td className="px-3 py-2 text-xs font-mono" style={{ color: 'var(--text-muted)' }}>
        {fmtTime(alarm.raisedAt)}
      </td>
      <td className="px-3 py-2">
        <button
          onClick={onAck}
          disabled={alarm.state === 'ACTIVE_ACKED'}
          className="px-2 py-1 text-xs rounded font-medium transition-colors disabled:opacity-30"
          style={{
            background: 'rgba(34,211,238,0.1)',
            color: '#22d3ee',
            border: '1px solid rgba(34,211,238,0.25)',
          }}
        >
          ACK
        </button>
      </td>
    </tr>
  );
}

// ── Alarm History Row ──────────────────────────────────────────────────────

function HistoryRow({ entry }: { entry: AlarmHistoryEntry }) {
  const eventColor: Record<string, string> = {
    RAISED:      '#fca5a5',
    ACKNOWLEDGED: '#fcd34d',
    'ACKNOWLEDGED & NORMALISED': '#fcd34d',
    CLEARED:     '#93c5fd',
    NORMALISED:  '#10b981',
  };
  const col = eventColor[entry.event] ?? '#94a3b8';

  return (
    <tr className="border-b hover:bg-white/3 transition-colors"
        style={{ borderColor: 'var(--border)' }}>
      <td className="px-3 py-1.5 text-xs font-mono" style={{ color: 'var(--text-muted)' }}>
        {fmtTime(entry.timestamp)}
      </td>
      <td className="px-3 py-1.5 text-xs font-mono font-semibold" style={{ color: '#e2e8f0' }}>
        {entry.tagId}
      </td>
      <td className="px-3 py-1.5 text-xs" style={{ color: 'var(--text-secondary)' }}>
        {entry.message}
      </td>
      <td className="px-3 py-1.5 text-xs font-semibold" style={{ color: col }}>
        {entry.event}
      </td>
    </tr>
  );
}

// ── Main Page ──────────────────────────────────────────────────────────────

export default function AlarmsPage() {
  const activeAlarms  = useScadaStore(s => s.activeAlarms);
  const alarmHistory  = useScadaStore(s => s.alarmHistory);
  const unackedCount  = useScadaStore(s => s.unackedCount);
  const acknowledgeAlarm = useScadaStore(s => s.acknowledgeAlarm);

  const [tab,          setTab]          = useState<'active' | 'history'>('active');
  const [filterPri,    setFilterPri]    = useState<string>('ALL');
  const [filterArea,   setFilterArea]   = useState<string>('ALL');
  const [filterState,  setFilterState]  = useState<string>('ALL');
  const [search,       setSearch]       = useState('');

  const areas = ['ALL', ...new Set(activeAlarms.map(a => a.area))];

  const filtered = activeAlarms.filter(a => {
    if (filterPri   !== 'ALL' && a.priority !== filterPri) return false;
    if (filterArea  !== 'ALL' && a.area     !== filterArea) return false;
    if (filterState !== 'ALL' && a.state    !== filterState) return false;
    if (search && !a.tagId.includes(search.toUpperCase()) &&
        !a.message.toLowerCase().includes(search.toLowerCase())) return false;
    return true;
  });

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold text-white">Alarm Management</h2>
          <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
            ISA-18.2 compliant alarm management — {activeAlarms.length} active,{' '}
            {unackedCount} unacknowledged
          </p>
        </div>
        <button
          onClick={() => acknowledgeAlarm('ALL')}
          disabled={unackedCount === 0}
          className="flex items-center gap-1.5 px-3 py-1.5 text-sm rounded-lg font-medium disabled:opacity-40"
          style={{ background: 'rgba(245,158,11,0.12)', color: '#fcd34d', border: '1px solid rgba(245,158,11,0.3)' }}
        >
          <CheckCheck size={14} />
          Acknowledge All
        </button>
      </div>

      {/* Summary pills */}
      <div className="flex gap-3">
        {[
          { label: 'HIGH Unacked',  count: activeAlarms.filter(a => a.priority === 'HIGH'   && a.state === 'ACTIVE_UNACKED').length, color: '#fca5a5' },
          { label: 'MED Unacked',   count: activeAlarms.filter(a => a.priority === 'MEDIUM' && a.state === 'ACTIVE_UNACKED').length, color: '#fcd34d' },
          { label: 'Total Active',  count: activeAlarms.length, color: '#22d3ee' },
          { label: 'History (24h)', count: alarmHistory.length,  color: '#94a3b8' },
        ].map(({ label, count, color }) => (
          <div key={label} className="scada-card px-4 py-2 text-xs flex items-center gap-2">
            <span className="text-2xl font-bold font-mono" style={{ color }}>{count}</span>
            <span style={{ color: 'var(--text-muted)' }}>{label}</span>
          </div>
        ))}
      </div>

      {/* Tabs */}
      <div className="flex border-b" style={{ borderColor: 'var(--border)' }}>
        {(['active', 'history'] as const).map(t => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className="px-4 py-2 text-sm font-medium capitalize transition-colors"
            style={{
              color: tab === t ? '#22d3ee' : 'var(--text-muted)',
              borderBottom: tab === t ? '2px solid #22d3ee' : '2px solid transparent',
            }}
          >
            {t === 'active'
              ? <>Active Alarms {activeAlarms.length > 0 && <span className="ml-1 text-xs">({activeAlarms.length})</span>}</>
              : <>History {alarmHistory.length > 0 && <span className="ml-1 text-xs">({alarmHistory.length})</span>}</>
            }
          </button>
        ))}
      </div>

      {tab === 'active' && (
        <>
          {/* Filters */}
          <div className="flex items-center gap-3 flex-wrap">
            <Filter size={14} style={{ color: 'var(--text-muted)' }} />
            <input
              type="text"
              placeholder="Search tag / message…"
              value={search}
              onChange={e => setSearch(e.target.value)}
              className="px-3 py-1.5 text-xs rounded-lg w-48"
              style={{ background: 'var(--bg-surface)', border: '1px solid var(--border-light)', color: 'white' }}
            />
            {[
              { label: 'Priority', state: filterPri,   setState: setFilterPri,   opts: ['ALL', 'HIGH', 'MEDIUM', 'LOW'] },
              { label: 'State',    state: filterState, setState: setFilterState, opts: ['ALL', 'ACTIVE_UNACKED', 'ACTIVE_ACKED', 'RETURNED_UNACKED'] },
            ].map(({ label, state, setState, opts }) => (
              <select
                key={label}
                value={state}
                onChange={e => setState(e.target.value)}
                className="px-2 py-1.5 text-xs rounded-lg"
                style={{ background: 'var(--bg-surface)', border: '1px solid var(--border-light)', color: 'var(--text-secondary)' }}
              >
                {opts.map(o => <option key={o} value={o}>{o === 'ALL' ? `All ${label}` : o}</option>)}
              </select>
            ))}
          </div>

          {/* Active alarms table */}
          <div className="scada-card overflow-auto">
            {filtered.length === 0 ? (
              <div className="flex flex-col items-center py-16 gap-3" style={{ color: 'var(--text-muted)' }}>
                <BellOff size={32} opacity={0.3} />
                <span className="text-sm">
                  {activeAlarms.length === 0 ? 'No active alarms — plant operating normally' : 'No alarms match current filter'}
                </span>
              </div>
            ) : (
              <table className="w-full">
                <thead>
                  <tr style={{ borderBottom: '1px solid var(--border)' }}>
                    {['Priority', 'Tag', 'Message', 'Value', 'State', 'Raised At', 'Action']
                      .map(h => (
                        <th key={h} className="px-3 py-2 text-left text-xs font-semibold uppercase tracking-wider"
                            style={{ color: 'var(--text-muted)' }}>
                          {h}
                        </th>
                      ))}
                  </tr>
                </thead>
                <tbody>
                  {filtered.map(alarm => (
                    <ActiveAlarmRow
                      key={alarm.id}
                      alarm={alarm}
                      onAck={() => acknowledgeAlarm(alarm.id)}
                    />
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </>
      )}

      {tab === 'history' && (
        <div className="scada-card overflow-auto">
          {alarmHistory.length === 0 ? (
            <div className="flex flex-col items-center py-16 gap-3" style={{ color: 'var(--text-muted)' }}>
              <Clock size={32} opacity={0.3} />
              <span className="text-sm">No alarm history yet</span>
            </div>
          ) : (
            <table className="w-full">
              <thead>
                <tr style={{ borderBottom: '1px solid var(--border)' }}>
                  {['Timestamp', 'Tag', 'Message', 'Event']
                    .map(h => (
                      <th key={h} className="px-3 py-2 text-left text-xs font-semibold uppercase tracking-wider"
                          style={{ color: 'var(--text-muted)' }}>
                        {h}
                      </th>
                    ))}
                </tr>
              </thead>
              <tbody>
                {alarmHistory.map(entry => (
                  <HistoryRow key={entry.id} entry={entry} />
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}
    </div>
  );
}
