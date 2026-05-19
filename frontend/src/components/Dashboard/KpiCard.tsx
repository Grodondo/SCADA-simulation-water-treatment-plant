import type { ReactNode } from 'react';
import type { LucideIcon } from 'lucide-react';

interface KpiCardProps {
  title:     string;
  value:     string | number;
  unit?:     string;
  icon:      ReactNode;
  status?:   'normal' | 'warning' | 'alarm' | 'inactive';
  subtitle?: string;
  trend?:    number;          // positive = up, negative = down (shown as arrow)
}

const STATUS_COLORS = {
  normal:   { val: '#22d3ee', bg: 'rgba(34,211,238,0.06)',  border: 'rgba(34,211,238,0.2)'  },
  warning:  { val: '#f59e0b', bg: 'rgba(245,158,11,0.06)', border: 'rgba(245,158,11,0.2)'  },
  alarm:    { val: '#ef4444', bg: 'rgba(239,68,68,0.06)',   border: 'rgba(239,68,68,0.25)'  },
  inactive: { val: '#64748b', bg: 'rgba(100,116,139,0.04)', border: 'rgba(100,116,139,0.15)' },
};

export default function KpiCard({ title, value, unit, icon, status = 'normal', subtitle, trend }: KpiCardProps) {
  const col = STATUS_COLORS[status];

  return (
    <div
      className="rounded-xl p-4 flex flex-col gap-3 transition-all duration-200"
      style={{ background: col.bg, border: `1px solid ${col.border}` }}
    >
      {/* Title row */}
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold tracking-wider uppercase"
              style={{ color: 'var(--text-muted)' }}>
          {title}
        </span>
        <span style={{ color: col.val, opacity: 0.7 }}>{icon}</span>
      </div>

      {/* Value */}
      <div className="flex items-end gap-1.5">
        <span
          className="text-3xl font-bold font-mono tabular-nums leading-none value-transition"
          style={{ color: col.val }}
        >
          {typeof value === 'number' ? value.toLocaleString(undefined, { maximumFractionDigits: 1 }) : value}
        </span>
        {unit && (
          <span className="text-sm font-medium pb-0.5" style={{ color: 'var(--text-secondary)' }}>
            {unit}
          </span>
        )}
        {trend !== undefined && (
          <span
            className="text-xs pb-0.5 font-mono ml-1"
            style={{ color: trend >= 0 ? '#10b981' : '#ef4444' }}
          >
            {trend >= 0 ? '▲' : '▼'}
          </span>
        )}
      </div>

      {/* Subtitle */}
      {subtitle && (
        <div className="text-xs" style={{ color: 'var(--text-muted)' }}>
          {subtitle}
        </div>
      )}
    </div>
  );
}
