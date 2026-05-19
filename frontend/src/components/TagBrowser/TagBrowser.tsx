/**
 * TagBrowser.tsx
 * Searchable / filterable table of all I/O tags in the system.
 * Shows live values, engineering units, alarm limits, and quality.
 * Clicking a writable tag opens the ControlDialog.
 */

import { useState, useMemo } from 'react';
import { Search, Edit3 } from 'lucide-react';
import { useScadaStore } from '../../store/scadaStore';
import ControlDialog from '../ProcessView/ControlDialog';
import type { TagDefinition, EquipmentControlTarget } from '../../types/scada';

const QUALITY_COLOR: Record<string, string> = {
  GOOD:      '#10b981',
  UNCERTAIN: '#f59e0b',
  BAD:       '#ef4444',
};

const TYPE_BADGE: Record<string, { label: string; color: string }> = {
  ANALOG_IN:    { label: 'AI',  color: '#22d3ee' },
  ANALOG_OUT:   { label: 'AO',  color: '#f59e0b' },
  DISCRETE_IN:  { label: 'DI',  color: '#94a3b8' },
  DISCRETE_OUT: { label: 'DO',  color: '#10b981' },
};

function ValueCell({ tag }: { tag: TagDefinition }) {
  const isDiscrete = tag.type === 'DISCRETE_IN' || tag.type === 'DISCRETE_OUT';
  if (isDiscrete) {
    const label = tag.states?.[tag.value] ?? String(tag.value);
    const col   = tag.value === 1 ? '#10b981' : tag.value === 2 ? '#ef4444' : '#64748b';
    return <span className="font-mono text-sm font-semibold" style={{ color: col }}>{label}</span>;
  }
  // Check alarm state
  const inHiHi = tag.hihi !== null && tag.value >= (tag.hihi ?? Infinity);
  const inLolo = tag.lolo !== null && tag.value <= (tag.lolo ?? -Infinity);
  const inHi   = tag.hi   !== null && tag.value >= (tag.hi   ?? Infinity);
  const inLo   = tag.lo   !== null && tag.value <= (tag.lo   ?? -Infinity);
  const col    = inHiHi || inLolo ? '#ef4444' : inHi || inLo ? '#f59e0b' : '#22d3ee';
  return (
    <span className="font-mono text-sm font-semibold" style={{ color: col }}>
      {tag.value.toFixed(tag.unit === 'pH' || tag.unit === 'bar' || tag.unit === 'mg/L' ? 3 : 1)}&nbsp;
      <span className="font-normal text-xs" style={{ color: 'var(--text-muted)' }}>{tag.unit}</span>
    </span>
  );
}

function AlarmLimits({ tag }: { tag: TagDefinition }) {
  if (tag.hihi === null && tag.hi === null && tag.lo === null && tag.lolo === null) {
    return <span style={{ color: 'var(--text-muted)' }}>—</span>;
  }
  return (
    <span className="font-mono text-xs" style={{ color: 'var(--text-muted)' }}>
      {tag.lolo !== null && <span style={{ color: '#ef4444' }}>LL:{tag.lolo} </span>}
      {tag.lo   !== null && <span style={{ color: '#f59e0b' }}>L:{tag.lo} </span>}
      {tag.hi   !== null && <span style={{ color: '#f59e0b' }}>H:{tag.hi} </span>}
      {tag.hihi !== null && <span style={{ color: '#ef4444' }}>HH:{tag.hihi}</span>}
    </span>
  );
}

export default function TagBrowser() {
  const tagCatalog   = useScadaStore(s => s.tagCatalog);
  const sendCommand  = useScadaStore(s => s.sendCommand);

  const [search,      setSearch]      = useState('');
  const [filterArea,  setFilterArea]  = useState('ALL');
  const [filterType,  setFilterType]  = useState('ALL');
  const [controlTag,  setControlTag]  = useState<EquipmentControlTarget | null>(null);
  const [sortCol,     setSortCol]     = useState<'id' | 'area' | 'value'>('id');
  const [sortAsc,     setSortAsc]     = useState(true);

  const tags    = Object.values(tagCatalog);
  const areas   = ['ALL', ...new Set(tags.map(t => t.area))];
  const types   = ['ALL', 'ANALOG_IN', 'ANALOG_OUT', 'DISCRETE_IN', 'DISCRETE_OUT'];

  const filtered = useMemo(() => {
    return tags
      .filter(t => {
        if (filterArea !== 'ALL' && t.area !== filterArea) return false;
        if (filterType !== 'ALL' && t.type !== filterType) return false;
        if (search) {
          const q = search.toLowerCase();
          if (!t.id.toLowerCase().includes(q) &&
              !t.description.toLowerCase().includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        let cmp = 0;
        if      (sortCol === 'id')    cmp = a.id.localeCompare(b.id);
        else if (sortCol === 'area')  cmp = a.area.localeCompare(b.area);
        else if (sortCol === 'value') cmp = a.value - b.value;
        return sortAsc ? cmp : -cmp;
      });
  }, [tags, filterArea, filterType, search, sortCol, sortAsc]);

  function handleSort(col: typeof sortCol) {
    if (sortCol === col) setSortAsc(a => !a);
    else { setSortCol(col); setSortAsc(true); }
  }

  function openControl(tag: TagDefinition) {
    if (tag.type !== 'ANALOG_OUT' && tag.type !== 'DISCRETE_OUT') return;
    setControlTag({
      tagId:       tag.id,
      description: tag.description,
      type:        tag.type,
      value:       tag.value,
      states:      tag.states,
      min:         tag.min,
      max:         tag.max,
      unit:        tag.unit,
    });
  }

  const SortArrow = ({ col }: { col: typeof sortCol }) => (
    <span className="ml-1 opacity-50">
      {sortCol === col ? (sortAsc ? '▲' : '▼') : '⇅'}
    </span>
  );

  return (
    <div className="space-y-4">
      {/* Header */}
      <div>
        <h2 className="text-lg font-semibold text-white">Tag Browser</h2>
        <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
          {tags.length} tags configured — {filtered.length} shown — click writable tags (AO/DO) to control
        </p>
      </div>

      {/* Toolbar */}
      <div className="flex items-center gap-3 flex-wrap">
        <div className="relative">
          <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2" style={{ color: 'var(--text-muted)' }} />
          <input
            type="text"
            placeholder="Search tag ID or description…"
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="pl-8 pr-3 py-1.5 text-xs rounded-lg w-56"
            style={{ background: 'var(--bg-surface)', border: '1px solid var(--border-light)', color: 'white' }}
          />
        </div>

        <select
          value={filterArea}
          onChange={e => setFilterArea(e.target.value)}
          className="px-2 py-1.5 text-xs rounded-lg max-w-xs"
          style={{ background: 'var(--bg-surface)', border: '1px solid var(--border-light)', color: 'var(--text-secondary)' }}
        >
          {areas.map(a => <option key={a} value={a}>{a === 'ALL' ? 'All Areas' : a}</option>)}
        </select>

        <select
          value={filterType}
          onChange={e => setFilterType(e.target.value)}
          className="px-2 py-1.5 text-xs rounded-lg"
          style={{ background: 'var(--bg-surface)', border: '1px solid var(--border-light)', color: 'var(--text-secondary)' }}
        >
          {types.map(t => <option key={t} value={t}>{t === 'ALL' ? 'All Types' : t}</option>)}
        </select>
      </div>

      {/* Table */}
      <div className="scada-card overflow-auto">
        <table className="w-full">
          <thead>
            <tr style={{ borderBottom: '1px solid var(--border)' }}>
              {([
                ['id',    'Tag ID'],
                ['area',  'Area'],
                [null,    'Type'],
                [null,    'Description'],
                ['value', 'Live Value'],
                [null,    'Alarm Limits'],
                [null,    'Quality'],
                [null,    ''],
              ] as [typeof sortCol | null, string][]).map(([col, label]) => (
                <th
                  key={label}
                  onClick={() => col && handleSort(col)}
                  className={`px-3 py-2.5 text-left text-xs font-semibold uppercase tracking-wider ${col ? 'cursor-pointer hover:text-white' : ''}`}
                  style={{ color: 'var(--text-muted)' }}
                >
                  {label}{col && <SortArrow col={col} />}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {filtered.map(tag => {
              const isWritable = tag.type === 'ANALOG_OUT' || tag.type === 'DISCRETE_OUT';
              const badge = TYPE_BADGE[tag.type];
              return (
                <tr
                  key={tag.id}
                  className="border-b transition-colors hover:bg-white/3"
                  style={{ borderColor: 'var(--border)' }}
                >
                  <td className="px-3 py-2 text-xs font-mono font-bold" style={{ color: '#e2e8f0' }}>
                    {tag.id}
                  </td>
                  <td className="px-3 py-2 text-xs" style={{ color: 'var(--text-muted)', maxWidth: 160 }}>
                    {tag.area.split('—')[0].trim()}
                  </td>
                  <td className="px-3 py-2">
                    <span
                      className="text-xs font-mono font-bold px-1.5 py-0.5 rounded"
                      style={{ color: badge.color, background: `${badge.color}18` }}
                    >
                      {badge.label}
                    </span>
                  </td>
                  <td className="px-3 py-2 text-xs" style={{ color: 'var(--text-secondary)' }}>
                    {tag.description}
                  </td>
                  <td className="px-3 py-2">
                    <ValueCell tag={tag} />
                  </td>
                  <td className="px-3 py-2 text-xs">
                    <AlarmLimits tag={tag} />
                  </td>
                  <td className="px-3 py-2">
                    <span
                      className="text-xs font-mono"
                      style={{ color: QUALITY_COLOR[tag.quality ?? 'GOOD'] ?? '#94a3b8' }}
                    >
                      ● {tag.quality ?? 'GOOD'}
                    </span>
                  </td>
                  <td className="px-3 py-2">
                    {isWritable && (
                      <button
                        onClick={() => openControl(tag)}
                        className="flex items-center gap-1 px-2 py-1 text-xs rounded transition-colors"
                        style={{
                          background: 'rgba(34,211,238,0.08)',
                          color: '#22d3ee',
                          border: '1px solid rgba(34,211,238,0.2)',
                        }}
                      >
                        <Edit3 size={11} />
                        Set
                      </button>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>

        {filtered.length === 0 && (
          <div className="py-16 text-center text-sm" style={{ color: 'var(--text-muted)' }}>
            No tags match the current filter
          </div>
        )}
      </div>

      {/* Control dialog */}
      {controlTag && (
        <ControlDialog
          target={controlTag}
          onClose={() => setControlTag(null)}
          onSend={(tagId, value) => { sendCommand(tagId, value); setControlTag(null); }}
        />
      )}
    </div>
  );
}
