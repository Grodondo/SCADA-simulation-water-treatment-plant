/**
 * TrendsPage.tsx
 * Historical trend charting using Recharts.
 * Fetches data from the SCADA historian via REST API.
 */

import { useState, useEffect, useCallback } from 'react';
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid,
  Tooltip, Legend, ResponsiveContainer,
} from 'recharts';
import { RefreshCw, ZoomIn } from 'lucide-react';
import { useScadaStore } from '../../store/scadaStore';

interface TrendRecord {
  ts: number;
  [tagId: string]: number;
}

const TREND_COLORS = [
  '#22d3ee', '#10b981', '#f59e0b', '#ef4444',
  '#8b5cf6', '#ec4899', '#06b6d4', '#84cc16',
];

const DURATION_OPTIONS = [
  { label: '15 min', value: 900 },
  { label: '1 hour', value: 3600 },
  { label: '4 hours', value: 14400 },
  { label: '8 hours', value: 28800 },
  { label: '24 hours', value: 86400 },
];

// Tags selectable for trending, grouped by area
const TRENDABLE_TAGS = [
  { id: 'FIT-101', label: 'FIT-101 — Intake Flow (L/min)',          area: '100' },
  { id: 'LIT-101', label: 'LIT-101 — Wet Well Level (%)',           area: '100' },
  { id: 'AIT-201', label: 'AIT-201 — Raw pH',                       area: '200' },
  { id: 'AIT-202', label: 'AIT-202 — Raw Turbidity (NTU)',          area: '200' },
  { id: 'AIT-203', label: 'AIT-203 — Post-Coag pH',                 area: '200' },
  { id: 'DOS-201', label: 'DOS-201 — Coagulant Dose (mL/min)',      area: '200' },
  { id: 'DOS-202', label: 'DOS-202 — Chlorine Dose (mL/min)',       area: '200' },
  { id: 'LIT-301', label: 'LIT-301 — Sed Tank Level (%)',           area: '300' },
  { id: 'FIT-301', label: 'FIT-301 — Filter Inlet Flow (L/min)',    area: '300' },
  { id: 'PDT-301', label: 'PDT-301 — Filter Diff Pressure (kPa)',   area: '300' },
  { id: 'AIT-301', label: 'AIT-301 — Settled Turbidity (NTU)',      area: '300' },
  { id: 'LIT-401', label: 'LIT-401 — Clear Well Level (%)',         area: '400' },
  { id: 'FIT-401', label: 'FIT-401 — Distribution Flow (L/min)',    area: '400' },
  { id: 'PIT-401', label: 'PIT-401 — Distribution Pressure (bar)',  area: '400' },
  { id: 'AIT-401', label: 'AIT-401 — Residual Chlorine (mg/L)',     area: '400' },
];

function formatTs(ts: number) {
  return new Date(ts).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
}

function CustomTooltip({ active, payload, label }: {
  active?: boolean; payload?: Array<{ color: string; name: string; value: number }>;
  label?: number;
}) {
  if (!active || !payload?.length) return null;
  return (
    <div className="scada-card p-2 text-xs" style={{ minWidth: 160 }}>
      <div className="font-mono mb-1" style={{ color: 'var(--text-secondary)' }}>
        {label ? formatTs(label) : ''}
      </div>
      {payload.map(p => (
        <div key={p.name} className="flex justify-between gap-4" style={{ color: p.color }}>
          <span>{p.name}</span>
          <span className="font-mono font-semibold">{p.value?.toFixed(3)}</span>
        </div>
      ))}
    </div>
  );
}

export default function TrendsPage() {
  const [selectedTags, setSelectedTags] = useState<string[]>(['FIT-101', 'LIT-401']);
  const [duration,     setDuration]     = useState(3600);
  const [data,         setData]         = useState<TrendRecord[]>([]);
  const [loading,      setLoading]      = useState(false);
  const [autoRefresh,  setAutoRefresh]  = useState(true);

  const fetchData = useCallback(async () => {
    if (selectedTags.length === 0) { setData([]); return; }
    setLoading(true);
    try {
      const tagParam = selectedTags.join(',');
      const res  = await fetch(`/api/history?tags=${tagParam}&duration=${duration}&maxPoints=600`);
      const json = await res.json();
      setData(json.data ?? []);
    } catch (err) {
      console.error('[Trends] fetch error:', err);
    } finally {
      setLoading(false);
    }
  }, [selectedTags, duration]);

  // Initial load + poll every 10 s when auto-refresh is on
  useEffect(() => {
    fetchData();
    if (!autoRefresh) return;
    const t = setInterval(fetchData, 10_000);
    return () => clearInterval(t);
  }, [fetchData, autoRefresh]);

  function toggleTag(id: string) {
    setSelectedTags(prev =>
      prev.includes(id) ? prev.filter(t => t !== id) : [...prev, id]
    );
  }

  const areas = [...new Set(TRENDABLE_TAGS.map(t => t.area))];

  return (
    <div className="space-y-4 h-full flex flex-col">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold text-white">Trend Historian</h2>
          <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
            Historical data from the SCADA historian database — SQLite back-end
          </p>
        </div>
        <div className="flex items-center gap-3">
          {/* Auto-refresh toggle */}
          <label className="flex items-center gap-2 text-xs cursor-pointer"
                 style={{ color: 'var(--text-secondary)' }}>
            <input
              type="checkbox"
              checked={autoRefresh}
              onChange={e => setAutoRefresh(e.target.checked)}
              className="accent-cyan-400"
            />
            Auto-refresh
          </label>
          <button
            onClick={fetchData}
            disabled={loading}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs rounded-lg font-medium disabled:opacity-50"
            style={{ background: 'rgba(34,211,238,0.1)', color: '#22d3ee', border: '1px solid rgba(34,211,238,0.25)' }}
          >
            <RefreshCw size={13} className={loading ? 'animate-spin' : ''} />
            Refresh
          </button>
        </div>
      </div>

      <div className="flex gap-4 flex-1 min-h-0">
        {/* Left: tag selector + time range */}
        <div className="scada-card p-3 w-64 flex-shrink-0 flex flex-col gap-3 overflow-auto">
          {/* Time range */}
          <div>
            <div className="text-xs uppercase tracking-wider mb-2" style={{ color: 'var(--text-muted)' }}>
              Time Range
            </div>
            {DURATION_OPTIONS.map(opt => (
              <button
                key={opt.value}
                onClick={() => setDuration(opt.value)}
                className="block w-full text-left text-xs px-3 py-1.5 rounded mb-0.5 transition-colors"
                style={{
                  background: duration === opt.value ? 'rgba(34,211,238,0.12)' : 'transparent',
                  color:      duration === opt.value ? '#22d3ee' : 'var(--text-secondary)',
                  border:     `1px solid ${duration === opt.value ? 'rgba(34,211,238,0.3)' : 'transparent'}`,
                }}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {/* Tag selection */}
          <div className="flex-1 overflow-auto">
            <div className="text-xs uppercase tracking-wider mb-2" style={{ color: 'var(--text-muted)' }}>
              Tags ({selectedTags.length} selected)
            </div>
            {areas.map(area => (
              <div key={area} className="mb-3">
                <div className="text-xs font-semibold mb-1 px-1"
                     style={{ color: '#2a4a6e' }}>
                  Area {area}
                </div>
                {TRENDABLE_TAGS.filter(t => t.area === area).map((tag, idx) => {
                  const color = TREND_COLORS[selectedTags.indexOf(tag.id) % TREND_COLORS.length];
                  const checked = selectedTags.includes(tag.id);
                  return (
                    <label
                      key={tag.id}
                      className="flex items-center gap-2 text-xs px-2 py-1.5 rounded cursor-pointer hover:bg-white/5 transition-colors"
                      style={{ color: checked ? color : 'var(--text-secondary)' }}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleTag(tag.id)}
                        className="flex-shrink-0"
                        style={{ accentColor: color }}
                      />
                      <span className="truncate">{tag.label}</span>
                    </label>
                  );
                })}
              </div>
            ))}
          </div>

          {/* Clear selection */}
          <button
            onClick={() => setSelectedTags([])}
            className="text-xs py-1.5 rounded text-center transition-colors"
            style={{ color: 'var(--text-muted)', border: '1px solid var(--border)' }}
          >
            Clear All
          </button>
        </div>

        {/* Right: chart */}
        <div className="scada-card p-4 flex-1 flex flex-col">
          {data.length === 0 && !loading ? (
            <div className="flex-1 flex flex-col items-center justify-center gap-3"
                 style={{ color: 'var(--text-muted)' }}>
              <ZoomIn size={32} opacity={0.3} />
              <div className="text-sm">
                {selectedTags.length === 0
                  ? 'Select tags from the left panel'
                  : 'No historical data yet — the historian logs every 5 seconds'}
              </div>
            </div>
          ) : (
            <>
              <div className="flex items-center justify-between mb-3">
                <span className="text-xs" style={{ color: 'var(--text-muted)' }}>
                  {data.length} data points
                </span>
                {data.length > 0 && (
                  <span className="text-xs font-mono" style={{ color: 'var(--text-muted)' }}>
                    {formatTs(data[0]?.ts)} — {formatTs(data[data.length - 1]?.ts)}
                  </span>
                )}
              </div>
              <ResponsiveContainer width="100%" height="100%" minHeight={300}>
                <LineChart data={data} margin={{ top: 5, right: 20, left: 0, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1e2d42" />
                  <XAxis
                    dataKey="ts"
                    tickFormatter={formatTs}
                    tick={{ fill: '#475569', fontSize: 10, fontFamily: 'monospace' }}
                    stroke="#1e2d42"
                    interval="preserveStartEnd"
                  />
                  <YAxis
                    tick={{ fill: '#475569', fontSize: 10, fontFamily: 'monospace' }}
                    stroke="#1e2d42"
                    width={50}
                  />
                  <Tooltip content={<CustomTooltip />} />
                  <Legend
                    wrapperStyle={{ fontSize: 11, fontFamily: 'monospace', color: '#94a3b8' }}
                  />
                  {selectedTags.map((tagId, idx) => (
                    <Line
                      key={tagId}
                      type="monotone"
                      dataKey={tagId}
                      stroke={TREND_COLORS[idx % TREND_COLORS.length]}
                      strokeWidth={1.5}
                      dot={false}
                      activeDot={{ r: 4 }}
                      connectNulls
                    />
                  ))}
                </LineChart>
              </ResponsiveContainer>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
