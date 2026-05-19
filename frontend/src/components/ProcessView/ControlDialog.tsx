/**
 * ControlDialog.tsx
 * Modal dialog for operator equipment control actions.
 * Opened when clicking pumps, valves, or dosing equipment on the P&ID.
 */

import { useState, useEffect } from 'react';
import { X, AlertTriangle, Power, PowerOff, RotateCcw } from 'lucide-react';
import type { EquipmentControlTarget } from '../../types/scada';

interface Props {
  target:  EquipmentControlTarget;
  onClose: () => void;
  onSend:  (tagId: string, value: number) => void;
}

export default function ControlDialog({ target, onClose, onSend }: Props) {
  const [inputValue, setInputValue] = useState(String(target.value));
  const [confirmed, setConfirmed]   = useState(false);

  useEffect(() => {
    setInputValue(String(target.value));
    setConfirmed(false);
  }, [target.tagId, target.value]);

  const isDiscrete = target.type === 'DISCRETE_OUT';

  function send(value: number) {
    onSend(target.tagId, value);
    onClose();
  }

  function handleAnalogSend() {
    const num = parseFloat(inputValue);
    if (isNaN(num)) return;
    if (!confirmed) { setConfirmed(true); return; }
    send(num);
  }

  const states = target.states ?? [];
  const curState = states[target.value] ?? String(target.value);
  const isRunning = target.value === 1;
  const isFault   = target.value === 2;

  return (
    <>
      {/* Backdrop */}
      <div
        className="fixed inset-0 z-40 bg-black/60 backdrop-blur-sm"
        onClick={onClose}
      />

      {/* Dialog */}
      <div
        className="fixed z-50 top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[380px] rounded-xl shadow-2xl"
        style={{ background: 'var(--bg-card)', border: '1px solid var(--border-light)' }}
      >
        {/* Header */}
        <div
          className="flex items-center justify-between px-5 py-4 border-b"
          style={{ borderColor: 'var(--border)' }}
        >
          <div>
            <div className="text-base font-semibold font-mono text-white">{target.tagId}</div>
            <div className="text-xs mt-0.5" style={{ color: 'var(--text-secondary)' }}>
              {target.description}
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg transition-colors hover:bg-white/10"
            style={{ color: 'var(--text-muted)' }}
          >
            <X size={16} />
          </button>
        </div>

        {/* Body */}
        <div className="px-5 py-4 space-y-4">
          {/* Current state */}
          <div
            className="flex items-center justify-between p-3 rounded-lg"
            style={{ background: 'var(--bg-surface)' }}
          >
            <span className="text-xs uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
              Current Value
            </span>
            <span
              className="text-lg font-bold font-mono"
              style={{
                color: isDiscrete
                  ? (isFault ? '#ef4444' : isRunning ? '#10b981' : '#64748b')
                  : '#22d3ee',
              }}
            >
              {isDiscrete ? curState : `${target.value.toFixed(1)} ${target.unit}`}
            </span>
          </div>

          {/* Operator warning */}
          <div
            className="flex items-start gap-2 text-xs p-3 rounded-lg"
            style={{ background: 'rgba(245,158,11,0.08)', color: '#fcd34d', border: '1px solid rgba(245,158,11,0.2)' }}
          >
            <AlertTriangle size={14} className="mt-0.5 flex-shrink-0" />
            <span>
              Operator action. Ensure plant conditions are safe before issuing this command.
            </span>
          </div>

          {/* Controls */}
          {isDiscrete ? (
            <div className="grid grid-cols-3 gap-2">
              <button
                onClick={() => send(1)}
                disabled={isRunning}
                className="flex flex-col items-center gap-1.5 py-3 rounded-lg text-xs font-semibold transition-all disabled:opacity-40"
                style={{
                  background: isRunning ? 'rgba(16,185,129,0.15)' : 'rgba(16,185,129,0.08)',
                  color: '#34d399',
                  border: '1px solid rgba(16,185,129,0.3)',
                }}
              >
                <Power size={16} />
                START
              </button>
              <button
                onClick={() => send(0)}
                disabled={!isRunning && !isFault}
                className="flex flex-col items-center gap-1.5 py-3 rounded-lg text-xs font-semibold transition-all disabled:opacity-40"
                style={{
                  background: 'rgba(100,116,139,0.08)',
                  color: '#94a3b8',
                  border: '1px solid rgba(100,116,139,0.3)',
                }}
              >
                <PowerOff size={16} />
                STOP
              </button>
              <button
                onClick={() => send(0)}
                className="flex flex-col items-center gap-1.5 py-3 rounded-lg text-xs font-semibold transition-all"
                style={{
                  background: 'rgba(239,68,68,0.08)',
                  color: '#fca5a5',
                  border: '1px solid rgba(239,68,68,0.3)',
                }}
              >
                <RotateCcw size={16} />
                RESET
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              <label className="text-xs uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
                Set Setpoint ({target.unit})
              </label>
              {/* Slider */}
              <input
                type="range"
                min={target.min ?? 0}
                max={target.max ?? 100}
                step={target.max && target.max <= 15 ? 0.1 : 1}
                value={parseFloat(inputValue) || 0}
                onChange={e => { setInputValue(e.target.value); setConfirmed(false); }}
                className="w-full accent-cyan-400"
              />
              <div className="flex gap-2">
                <input
                  type="number"
                  min={target.min ?? 0}
                  max={target.max ?? 100}
                  step={0.1}
                  value={inputValue}
                  onChange={e => { setInputValue(e.target.value); setConfirmed(false); }}
                  className="flex-1 px-3 py-2 rounded-lg text-sm font-mono text-white"
                  style={{ background: 'var(--bg-surface)', border: '1px solid var(--border-light)' }}
                />
                <button
                  onClick={handleAnalogSend}
                  className="px-4 py-2 rounded-lg text-sm font-semibold transition-all"
                  style={{
                    background: confirmed ? 'rgba(239,68,68,0.2)' : 'rgba(34,211,238,0.12)',
                    color:      confirmed ? '#fca5a5' : '#22d3ee',
                    border:     `1px solid ${confirmed ? 'rgba(239,68,68,0.4)' : 'rgba(34,211,238,0.3)'}`,
                  }}
                >
                  {confirmed ? 'CONFIRM !' : 'SET'}
                </button>
              </div>
              {target.min !== null && target.max !== null && (
                <div className="text-xs" style={{ color: 'var(--text-muted)' }}>
                  Range: {target.min} – {target.max} {target.unit}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </>
  );
}
