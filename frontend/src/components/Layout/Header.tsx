import { useEffect, useState } from 'react';
import { Wifi, WifiOff, Bell, AlertTriangle, CheckCircle, Activity } from 'lucide-react';
import { useScadaStore } from '../../store/scadaStore';

export default function Header() {
  const connected    = useScadaStore(s => s.connected);
  const connecting   = useScadaStore(s => s.connecting);
  const plantStatus  = useScadaStore(s => s.plantStatus);
  const unackedCount = useScadaStore(s => s.unackedCount);
  const lastUpdate   = useScadaStore(s => s.lastUpdate);

  const [time, setTime] = useState(new Date());
  useEffect(() => {
    const t = setInterval(() => setTime(new Date()), 1000);
    return () => clearInterval(t);
  }, []);

  const statusConfig = {
    RUNNING:  { label: 'Running',  cls: 'status-running',  icon: <CheckCircle size={12} /> },
    DEGRADED: { label: 'Degraded', cls: 'status-degraded', icon: <AlertTriangle size={12} /> },
    FAULT:    { label: 'Fault',    cls: 'status-fault',    icon: <AlertTriangle size={12} /> },
    SHUTDOWN: { label: 'Shutdown', cls: 'status-shutdown', icon: <Activity size={12} /> },
  } as const;

  const status = statusConfig[plantStatus];

  return (
    <header
      className="flex items-center justify-between px-6 py-3 border-b flex-shrink-0"
      style={{ background: 'var(--bg-panel)', borderColor: 'var(--border)', height: '52px' }}
    >
      {/* Left: plant title */}
      <div className="flex items-center gap-4">
        <h1 className="text-sm font-semibold tracking-wide text-white">
          Water Treatment Plant — SCADA HMI
        </h1>
        <span className={`status-chip ${status.cls}`}>
          {status.icon}
          {status.label}
        </span>
      </div>

      {/* Right: indicators */}
      <div className="flex items-center gap-5">
        {/* Active alarms indicator */}
        {unackedCount > 0 && (
          <div className="flex items-center gap-1.5 text-sm alarm-flash"
               style={{ color: '#fca5a5' }}>
            <Bell size={14} />
            <span className="font-mono font-semibold">{unackedCount}</span>
            <span className="text-xs">unacked</span>
          </div>
        )}

        {/* Connection status */}
        <div className="flex items-center gap-1.5 text-xs">
          {connected ? (
            <>
              <Wifi size={14} className="text-green-400" />
              <span className="text-green-400">Live</span>
            </>
          ) : connecting ? (
            <>
              <Wifi size={14} className="text-amber-400 animate-pulse" />
              <span className="text-amber-400">Connecting…</span>
            </>
          ) : (
            <>
              <WifiOff size={14} className="text-red-400" />
              <span className="text-red-400">Offline</span>
            </>
          )}
        </div>

        {/* Last update */}
        {lastUpdate && (
          <div className="text-xs font-mono" style={{ color: 'var(--text-muted)' }}>
            ⊙ {new Date(lastUpdate).toLocaleTimeString()}
          </div>
        )}

        {/* Clock */}
        <div
          className="text-sm font-mono font-medium tabular-nums"
          style={{ color: 'var(--text-secondary)', minWidth: '75px', textAlign: 'right' }}
        >
          {time.toLocaleTimeString()}
        </div>
      </div>
    </header>
  );
}
