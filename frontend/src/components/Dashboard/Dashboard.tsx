import { Droplets, Gauge, Waves, Bell, Zap, Activity, Beaker, Filter } from 'lucide-react';
import KpiCard from './KpiCard';
import { useScadaStore } from '../../store/scadaStore';
import type { ActiveAlarm } from '../../types/scada';
import { Link } from 'react-router-dom';

function alarmStatus(alarms: ActiveAlarm[], tagId: string): 'alarm' | 'warning' | 'normal' {
  const a = alarms.find(a => a.tagId === tagId);
  if (!a) return 'normal';
  return a.priority === 'HIGH' ? 'alarm' : 'warning';
}

/** Compact inline pump status strip */
function PumpStrip({ label, value }: { label: string; value: number }) {
  const states = ['STOPPED', 'RUNNING', 'FAULT'];
  const cls = value === 1 ? 'status-running' : value === 2 ? 'status-fault' : 'status-stopped';
  return (
    <div className="flex items-center justify-between py-2 border-b last:border-0"
         style={{ borderColor: 'var(--border)' }}>
      <span className="text-sm font-mono" style={{ color: 'var(--text-secondary)' }}>{label}</span>
      <span className={`status-chip text-xs ${cls}`}>{states[value] ?? '—'}</span>
    </div>
  );
}

/** Inline level bar indicator */
function LevelBar({ label, value, unit = '%', hihi, hi, lo, lolo }:
  { label: string; value: number; unit?: string; hihi?: number | null; hi?: number | null; lo?: number | null; lolo?: number | null }) {
  const pct = Math.min(100, Math.max(0, value));
  const color = (hihi && value >= hihi) || (lolo !== undefined && lolo !== null && value <= lolo)
    ? '#ef4444'
    : (hi && value >= hi) || (lo !== undefined && lo !== null && value <= lo)
      ? '#f59e0b'
      : '#22d3ee';

  return (
    <div className="mb-3">
      <div className="flex justify-between text-xs mb-1">
        <span style={{ color: 'var(--text-secondary)' }}>{label}</span>
        <span className="font-mono font-medium" style={{ color }}>{value.toFixed(1)} {unit}</span>
      </div>
      <div className="h-2 rounded-full overflow-hidden" style={{ background: 'var(--border)' }}>
        <div
          className="h-full rounded-full transition-all duration-500"
          style={{ width: `${pct}%`, background: color }}
        />
      </div>
    </div>
  );
}

export default function Dashboard() {
  const tags         = useScadaStore(s => s.tagCatalog);
  const activeAlarms = useScadaStore(s => s.activeAlarms);
  const plantStatus  = useScadaStore(s => s.plantStatus);
  const unackedCount = useScadaStore(s => s.unackedCount);

  const v = (id: string) => tags[id]?.value ?? 0;

  const distFlow = v('FIT-401');
  const cwLevel  = v('LIT-401');
  const residCl  = v('AIT-401');
  const rawPh    = v('AIT-201');

  return (
    <div className="space-y-5">
      {/* Page title */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold text-white">Operations Dashboard</h2>
          <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
            Live plant overview — Water Treatment Plant WTP-01
          </p>
        </div>
        <Link
          to="/process-view"
          className="text-xs px-3 py-1.5 rounded-lg font-medium transition-colors"
          style={{ background: 'rgba(34,211,238,0.1)', color: '#22d3ee', border: '1px solid rgba(34,211,238,0.25)' }}
        >
          Open P&amp;ID →
        </Link>
      </div>

      {/* KPI row */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <KpiCard
          title="Distribution Flow"
          value={distFlow.toFixed(0)}
          unit="L/min"
          icon={<Droplets size={18} />}
          status={alarmStatus(activeAlarms, 'FIT-401')}
          subtitle={`Demand: ${(distFlow * 60 / 1000).toFixed(1)} m³/hr`}
        />
        <KpiCard
          title="Clear Well Level"
          value={cwLevel.toFixed(1)}
          unit="%"
          icon={<Waves size={18} />}
          status={alarmStatus(activeAlarms, 'LIT-401')}
          subtitle={`${(cwLevel * 800).toFixed(0)} L / 80,000 L`}
        />
        <KpiCard
          title="Residual Chlorine"
          value={residCl.toFixed(2)}
          unit="mg/L"
          icon={<Beaker size={18} />}
          status={alarmStatus(activeAlarms, 'AIT-401')}
          subtitle="Target: 0.2–3.0 mg/L"
        />
        <KpiCard
          title="Active Alarms"
          value={unackedCount}
          icon={<Bell size={18} />}
          status={unackedCount > 0 ? (activeAlarms.some(a => a.priority === 'HIGH') ? 'alarm' : 'warning') : 'normal'}
          subtitle={`${activeAlarms.length} total active`}
        />
      </div>

      {/* Second row */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <KpiCard
          title="Intake Flow"
          value={v('FIT-101').toFixed(0)}
          unit="L/min"
          icon={<Activity size={18} />}
          status={alarmStatus(activeAlarms, 'FIT-101')}
        />
        <KpiCard
          title="Raw Water pH"
          value={rawPh.toFixed(2)}
          unit="pH"
          icon={<Beaker size={18} />}
          status={alarmStatus(activeAlarms, 'AIT-201')}
          subtitle="Target: 6.5–8.0"
        />
        <KpiCard
          title="Filter ΔP"
          value={v('PDT-301').toFixed(1)}
          unit="kPa"
          icon={<Filter size={18} />}
          status={alarmStatus(activeAlarms, 'PDT-301')}
          subtitle="Backwash at 80 kPa"
        />
        <KpiCard
          title="Dist. Pressure"
          value={v('PIT-401').toFixed(2)}
          unit="bar"
          icon={<Gauge size={18} />}
          status={alarmStatus(activeAlarms, 'PIT-401')}
          subtitle="Target: 2.0–5.5 bar"
        />
      </div>

      {/* Detail panels row */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">

        {/* Tank levels panel */}
        <div className="scada-card p-4">
          <h3 className="text-xs font-semibold uppercase tracking-wider mb-4"
              style={{ color: 'var(--text-muted)' }}>
            Tank Levels
          </h3>
          <LevelBar
            label="Intake Wet Well (LIT-101)"
            value={v('LIT-101')}
            hihi={tags['LIT-101']?.hihi}
            hi={tags['LIT-101']?.hi}
            lo={tags['LIT-101']?.lo}
            lolo={tags['LIT-101']?.lolo}
          />
          <LevelBar
            label="Sedimentation Tank (LIT-301)"
            value={v('LIT-301')}
            hihi={tags['LIT-301']?.hihi}
            hi={tags['LIT-301']?.hi}
            lo={tags['LIT-301']?.lo}
            lolo={tags['LIT-301']?.lolo}
          />
          <LevelBar
            label="Clear Well (LIT-401)"
            value={v('LIT-401')}
            hihi={tags['LIT-401']?.hihi}
            hi={tags['LIT-401']?.hi}
            lo={tags['LIT-401']?.lo}
            lolo={tags['LIT-401']?.lolo}
          />
        </div>

        {/* Equipment status panel */}
        <div className="scada-card p-4">
          <h3 className="text-xs font-semibold uppercase tracking-wider mb-4"
              style={{ color: 'var(--text-muted)' }}>
            Equipment Status
          </h3>
          <PumpStrip label="PMP-101  Raw Water Pump 1"   value={v('PMP-101')} />
          <PumpStrip label="PMP-102  Raw Water Pump 2"   value={v('PMP-102')} />
          <PumpStrip label="PMP-201  Coagulant Dosing"   value={v('PMP-201')} />
          <PumpStrip label="PMP-202  Chlorine Dosing"    value={v('PMP-202')} />
          <PumpStrip label="PMP-401  Distribution P1"    value={v('PMP-401')} />
          <PumpStrip label="PMP-402  Distribution P2"    value={v('PMP-402')} />
        </div>

        {/* Active alarms panel */}
        <div className="scada-card p-4 flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-xs font-semibold uppercase tracking-wider"
                style={{ color: 'var(--text-muted)' }}>
              Active Alarms
            </h3>
            <Link to="/alarms" className="text-xs" style={{ color: '#22d3ee' }}>
              View all →
            </Link>
          </div>
          {activeAlarms.length === 0 ? (
            <div className="flex-1 flex items-center justify-center text-sm"
                 style={{ color: 'var(--text-muted)' }}>
              No active alarms
            </div>
          ) : (
            <div className="space-y-2 overflow-auto flex-1">
              {activeAlarms.slice(0, 6).map(alarm => (
                <div
                  key={alarm.id}
                  className={`text-xs p-2 rounded-md ${alarm.priority === 'HIGH' ? 'alarm-high' : 'alarm-medium'} ${alarm.state === 'ACTIVE_UNACKED' ? 'alarm-flash' : ''}`}
                >
                  <div className="font-semibold">{alarm.tagId}</div>
                  <div className="mt-0.5 opacity-80">{alarm.message}</div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Dosing / chemistry panel */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="scada-card p-4">
          <div className="text-xs uppercase tracking-wider mb-2" style={{ color: 'var(--text-muted)' }}>
            Coagulant Dose (DOS-201)
          </div>
          <div className="text-2xl font-bold font-mono" style={{ color: '#22d3ee' }}>
            {v('DOS-201').toFixed(1)}
            <span className="text-sm font-normal ml-1" style={{ color: 'var(--text-secondary)' }}>mL/min</span>
          </div>
          <div className="mt-2 text-xs" style={{ color: 'var(--text-muted)' }}>
            Raw turbidity: {v('AIT-202').toFixed(1)} NTU
          </div>
        </div>
        <div className="scada-card p-4">
          <div className="text-xs uppercase tracking-wider mb-2" style={{ color: 'var(--text-muted)' }}>
            Chlorine Dose (DOS-202)
          </div>
          <div className="text-2xl font-bold font-mono" style={{ color: '#22d3ee' }}>
            {v('DOS-202').toFixed(1)}
            <span className="text-sm font-normal ml-1" style={{ color: 'var(--text-secondary)' }}>mL/min</span>
          </div>
          <div className="mt-2 text-xs" style={{ color: 'var(--text-muted)' }}>
            Residual: {v('AIT-401').toFixed(2)} mg/L
          </div>
        </div>
        <div className="scada-card p-4">
          <div className="text-xs uppercase tracking-wider mb-2" style={{ color: 'var(--text-muted)' }}>
            Settled Turbidity (AIT-301)
          </div>
          <div className="text-2xl font-bold font-mono" style={{ color: alarmStatus(activeAlarms, 'AIT-301') === 'alarm' ? '#ef4444' : '#22d3ee' }}>
            {v('AIT-301').toFixed(1)}
            <span className="text-sm font-normal ml-1" style={{ color: 'var(--text-secondary)' }}>NTU</span>
          </div>
          <div className="mt-2 text-xs" style={{ color: 'var(--text-muted)' }}>
            Raw: {v('AIT-202').toFixed(1)} NTU
          </div>
        </div>
        <div className="scada-card p-4">
          <div className="text-xs uppercase tracking-wider mb-2" style={{ color: 'var(--text-muted)' }}>
            Intake Valve (VLV-101)
          </div>
          <div className="text-2xl font-bold font-mono" style={{ color: '#22d3ee' }}>
            {v('VLV-101').toFixed(0)}
            <span className="text-sm font-normal ml-1" style={{ color: 'var(--text-secondary)' }}>%</span>
          </div>
          <div className="mt-2 text-xs" style={{ color: 'var(--text-muted)' }}>
            Dist. valve: {v('VLV-401').toFixed(0)}%
          </div>
        </div>
      </div>
    </div>
  );
}
