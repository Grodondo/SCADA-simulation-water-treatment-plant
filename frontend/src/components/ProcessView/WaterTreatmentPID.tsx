/**
 * WaterTreatmentPID.tsx
 * ──────────────────────────────────────────────────────────────────────────────
 * Interactive SVG Piping & Instrumentation Diagram (P&ID) for the
 * Water Treatment Plant.  Follows ISA-5.1 / ISA-101 HMI conventions.
 *
 * Layout (L→R):
 *   [River Source] → [Intake Wet Well] → [Raw Water Pumps]
 *       → [Coagulation] → [Sedimentation] → [Filtration]
 *       → [Clear Well] → [Distribution Pumps] → [Network]
 *
 * Interactive elements:
 *   • Click any pump, valve, or dosing pump to open the ControlDialog.
 *   • Equipment glows amber/red when in alarm state.
 *   • Pipe flow animation when upstream pump is running.
 *   • Tank fill level animated in real time.
 */

import { useState, useCallback } from 'react';
import { useScadaStore } from '../../store/scadaStore';
import ControlDialog from './ControlDialog';
import type { EquipmentControlTarget, ActiveAlarm } from '../../types/scada';

interface PIDProps {
  onSendCommand: (tagId: string, value: number) => void;
}

// ── Helpers ────────────────────────────────────────────────────────────────

function alarmColor(alarms: ActiveAlarm[], tagId: string): string | null {
  const a = alarms.find(a => a.tagId === tagId);
  if (!a) return null;
  return a.priority === 'HIGH' ? '#ef4444' : '#f59e0b';
}

function levelColor(value: number, hihi?: number | null, hi?: number | null, lo?: number | null, lolo?: number | null): string {
  if ((hihi && value >= hihi) || (lolo !== undefined && lolo !== null && value <= lolo)) return '#ef4444';
  if ((hi && value >= hi) || (lo !== undefined && lo !== null && value <= lo)) return '#f59e0b';
  return '#1a6b9a';
}

// ── Sub-components ──────────────────────────────────────────────────────────

/** Animated tank with level fill */
function Tank({
  x, y, w, h, level, hihi, hi, lo, lolo, label, tagId, alarms,
}: {
  x: number; y: number; w: number; h: number; level: number;
  hihi?: number | null; hi?: number | null; lo?: number | null; lolo?: number | null;
  label: string; tagId: string; alarms: ActiveAlarm[];
}) {
  const fillH   = Math.max(0, Math.min(h - 4, (level / 100) * (h - 4)));
  const fillY   = y + h - 2 - fillH;
  const fill    = levelColor(level, hihi, hi, lo, lolo);
  const aColor  = alarmColor(alarms, tagId);

  // HH / H / L / LL tick marks
  const ticks = [
    { v: hihi, color: '#ef4444' },
    { v: hi,   color: '#f59e0b' },
    { v: lo,   color: '#f59e0b' },
    { v: lolo, color: '#ef4444' },
  ].filter(t => t.v !== null && t.v !== undefined) as { v: number; color: string }[];

  return (
    <g>
      {/* Alarm glow */}
      {aColor && (
        <rect x={x - 3} y={y - 3} width={w + 6} height={h + 6}
              rx={5} fill="none" stroke={aColor} strokeWidth={2} opacity={0.5}
              className="alarm-flash" />
      )}
      {/* Tank shell */}
      <rect x={x} y={y} width={w} height={h} rx={3}
            fill="#0a1628" stroke="#2a4a6e" strokeWidth={1.5} />
      {/* Liquid fill */}
      <rect x={x + 2} y={fillY} width={w - 4} height={fillH}
            rx={2} fill={fill} opacity={0.85}>
        <animate attributeName="y"      dur="0.5s" fill="freeze" values={`${fillY};${fillY}`} />
        <animate attributeName="height" dur="0.5s" fill="freeze" values={`${fillH};${fillH}`} />
      </rect>
      {/* Alarm limit tick marks */}
      {ticks.map((t, i) => {
        const ty = y + h - (t.v / 100) * h;
        return (
          <line key={i} x1={x + w - 8} y1={ty} x2={x + w + 4} y2={ty}
                stroke={t.color} strokeWidth={1.5} opacity={0.8} />
        );
      })}
      {/* Level text */}
      <text x={x + w / 2} y={y + h / 2 + 5} textAnchor="middle"
            fill="white" fontSize={10} fontWeight={600} fontFamily="monospace">
        {level.toFixed(1)}%
      </text>
      {/* Label */}
      <text x={x + w / 2} y={y + h + 14} textAnchor="middle"
            fill="#94a3b8" fontSize={9} fontFamily="monospace">
        {label}
      </text>
    </g>
  );
}

/** Centrifugal pump symbol (circle + flow arrow) */
function Pump({
  cx, cy, r = 18, running, fault, label, onClick,
}: {
  cx: number; cy: number; r?: number; running: boolean; fault: boolean;
  label: string; onClick: () => void;
}) {
  const fill   = fault ? '#450a0a' : running ? '#052e16' : '#192338';
  const stroke = fault ? '#ef4444' : running ? '#10b981' : '#475569';
  const glow   = fault ? '#ef4444' : running ? '#10b981' : 'none';

  return (
    <g className="cursor-pointer" onClick={onClick}>
      {running && (
        <circle cx={cx} cy={cy} r={r + 6} fill="none" stroke={glow}
                strokeWidth={1} opacity={0.35} className="alarm-flash" />
      )}
      {fault && (
        <circle cx={cx} cy={cy} r={r + 6} fill="none" stroke={glow}
                strokeWidth={2} opacity={0.6} className="alarm-flash" />
      )}
      <circle cx={cx} cy={cy} r={r} fill={fill} stroke={stroke} strokeWidth={2} />
      {/* Flow direction triangle */}
      <polygon
        points={`${cx - 6},${cy - 7} ${cx + 9},${cy} ${cx - 6},${cy + 7}`}
        fill={stroke} opacity={0.9}
      />
      {/* Rotation indicator when running */}
      {running && (
        <circle cx={cx} cy={cy} r={r - 6} fill="none" stroke={stroke}
                strokeWidth={1} strokeDasharray="3 3" opacity={0.5}>
          <animateTransform attributeName="transform" type="rotate"
            from={`0 ${cx} ${cy}`} to={`360 ${cx} ${cy}`} dur="2s" repeatCount="indefinite" />
        </circle>
      )}
      {/* Tag label */}
      <text x={cx} y={cy + r + 13} textAnchor="middle"
            fill="#94a3b8" fontSize={9} fontFamily="monospace">
        {label}
      </text>
    </g>
  );
}

/** ISA valve symbol (bowtie / butterfly) */
function Valve({
  cx, cy, open, label, onClick, isModulating = false, pct = 0,
}: {
  cx: number; cy: number; open: boolean; label: string;
  onClick: () => void; isModulating?: boolean; pct?: number;
}) {
  const col = open ? '#22d3ee' : '#475569';
  return (
    <g className="cursor-pointer" onClick={onClick}>
      {/* Bowtie shape */}
      <polygon
        points={`${cx - 10},${cy - 10} ${cx + 10},${cy + 10} ${cx + 10},${cy - 10} ${cx - 10},${cy + 10}`}
        fill={open ? 'rgba(34,211,238,0.15)' : '#192338'}
        stroke={col} strokeWidth={2}
      />
      {/* Actuator stem */}
      <line x1={cx} y1={cy - 10} x2={cx} y2={cy - 22} stroke={col} strokeWidth={2} />
      <rect x={cx - 8} y={cy - 30} width={16} height={8} rx={2}
            fill={open ? 'rgba(34,211,238,0.2)' : '#192338'} stroke={col} strokeWidth={1.5} />
      {/* Position label for modulating valves */}
      {isModulating && (
        <text x={cx + 14} y={cy + 4} fill="#22d3ee" fontSize={9} fontFamily="monospace">
          {pct.toFixed(0)}%
        </text>
      )}
      <text x={cx} y={cy + 22} textAnchor="middle"
            fill="#94a3b8" fontSize={9} fontFamily="monospace">
        {label}
      </text>
    </g>
  );
}

/** ISA instrument circle (transmitter / analyser) */
function Instrument({
  cx, cy, id, value, unit, alarms, showLine = true,
  lineX2, lineY2,
}: {
  cx: number; cy: number; id: string; value: number; unit: string;
  alarms: ActiveAlarm[]; showLine?: boolean;
  lineX2?: number; lineY2?: number;
}) {
  const aColor = alarmColor(alarms, id);
  const col    = aColor ?? '#22d3ee';

  return (
    <g>
      {showLine && lineX2 !== undefined && lineY2 !== undefined && (
        <line x1={cx} y1={cy} x2={lineX2} y2={lineY2}
              stroke="#2a4a6e" strokeWidth={1} strokeDasharray="3 3" />
      )}
      <circle cx={cx} cy={cy} r={16} fill="#0f1a2e" stroke={col} strokeWidth={1.5} />
      {aColor && (
        <circle cx={cx} cy={cy} r={19} fill="none" stroke={aColor}
                strokeWidth={1.5} opacity={0.6} className="alarm-flash" />
      )}
      <text x={cx} y={cy - 2} textAnchor="middle"
            fill={col} fontSize={7} fontWeight={700} fontFamily="monospace">
        {id.split('-')[0]}
      </text>
      <text x={cx} y={cy + 6} textAnchor="middle"
            fill={col} fontSize={7} fontFamily="monospace">
        {id.split('-')[1]}
      </text>
      {/* Value bubble below */}
      <rect x={cx - 24} y={cy + 19} width={48} height={13} rx={3}
            fill="#0a1628" stroke={col} strokeWidth={1} opacity={0.9} />
      <text x={cx} y={cy + 29} textAnchor="middle"
            fill={col} fontSize={8} fontFamily="monospace" fontWeight={600}>
        {value.toFixed(unit === 'pH' || unit === 'bar' || unit === 'mg/L' ? 2 : 1)} {unit}
      </text>
    </g>
  );
}

/** Animated pipe segment.  flowActive drives the dash animation. */
function Pipe({
  d, flowActive, flowSlow = false,
}: {
  d: string; flowActive: boolean; flowSlow?: boolean;
}) {
  return (
    <>
      {/* Base pipe */}
      <path d={d} fill="none" stroke="#1e3a5c" strokeWidth={6} strokeLinecap="round" />
      {/* Flow overlay */}
      {flowActive && (
        <path
          d={d}
          fill="none"
          stroke="#22d3ee"
          strokeWidth={3}
          strokeLinecap="round"
          className={flowSlow ? 'pipe-flow-slow' : 'pipe-flow'}
          opacity={0.7}
        />
      )}
    </>
  );
}

/** Dosing injection point (T-junction with a small barrel symbol) */
function DosingPoint({
  x, y, fromY, label, running, value, unit, onClick,
}: {
  x: number; y: number; fromY: number; label: string;
  running: boolean; value: number; unit: string; onClick: () => void;
}) {
  const col = running ? '#10b981' : '#475569';
  return (
    <g className="cursor-pointer" onClick={onClick}>
      {/* Dosing drop line */}
      <line x1={x} y1={fromY} x2={x} y2={y} stroke="#1e3a5c" strokeWidth={3} />
      {running && (
        <line x1={x} y1={fromY} x2={x} y2={y} stroke={col}
              strokeWidth={1.5} className="pipe-flow" opacity={0.7} />
      )}
      {/* Barrel symbol */}
      <ellipse cx={x} cy={fromY} rx={14} ry={7} fill="#0a1628" stroke={col} strokeWidth={1.5} />
      <rect x={x - 14} y={fromY - 4} width={28} height={16} fill="#0a1628" stroke={col} strokeWidth={1.5} />
      <ellipse cx={x} cy={fromY + 12} rx={14} ry={7} fill="#0a1628" stroke={col} strokeWidth={1.5} />
      <text x={x} y={fromY + 6} textAnchor="middle"
            fill={col} fontSize={7} fontFamily="monospace" fontWeight={700}>
        {value.toFixed(0)}
      </text>
      <text x={x} y={fromY - 16} textAnchor="middle"
            fill="#94a3b8" fontSize={9} fontFamily="monospace">
        {label}
      </text>
      <text x={x} y={fromY - 6} textAnchor="middle"
            fill={col} fontSize={7} fontFamily="monospace">
        {unit}
      </text>
    </g>
  );
}

// ── Main P&ID component ────────────────────────────────────────────────────

export default function WaterTreatmentPID({ onSendCommand }: PIDProps) {
  const tags    = useScadaStore(s => s.tagCatalog);
  const alarms  = useScadaStore(s => s.activeAlarms);
  const [controlTarget, setControlTarget] = useState<EquipmentControlTarget | null>(null);

  const v = (id: string) => tags[id]?.value ?? 0;

  const openControl = useCallback((tagId: string) => {
    const tag = tags[tagId];
    if (!tag) return;
    setControlTarget({
      tagId:       tag.id,
      description: tag.description,
      type:        tag.type,
      value:       tag.value,
      states:      tag.states,
      min:         tag.min,
      max:         tag.max,
      unit:        tag.unit,
    });
  }, [tags]);

  // Flow active flags
  const pmp101On = v('PMP-101') === 1;
  const pmp102On = v('PMP-102') === 1;
  const rawPumpsOn = pmp101On || pmp102On;
  const pmp401On = v('PMP-401') === 1;
  const pmp402On = v('PMP-402') === 1;
  const distOn   = pmp401On || pmp402On;

  // SVG viewBox: 1440 × 600
  const VW = 1440, VH = 600;
  const PIPE_Y = 295; // main horizontal pipe Y

  return (
    <div style={{ width: '100%', background: '#070d1a', borderRadius: 12, border: '1px solid #1e2d42', overflow: 'hidden' }}>
      <svg
        viewBox={`0 0 ${VW} ${VH}`}
        style={{ width: '100%', height: 'auto', display: 'block' }}
        role="img"
        aria-label="Water Treatment Plant P&ID"
      >
        <defs>
          <filter id="glow">
            <feGaussianBlur stdDeviation="3" result="coloredBlur" />
            <feMerge><feMergeNode in="coloredBlur" /><feMergeNode in="SourceGraphic" /></feMerge>
          </filter>
          <pattern id="grid" width="40" height="40" patternUnits="userSpaceOnUse">
            <path d="M 40 0 L 0 0 0 40" fill="none" stroke="#0d1625" strokeWidth="0.5" />
          </pattern>
        </defs>

        {/* Background */}
        <rect width={VW} height={VH} fill="#070d1a" />
        <rect width={VW} height={VH} fill="url(#grid)" />

        {/* ── Area labels ── */}
        {[
          { x: 20,   label: '100 — INTAKE' },
          { x: 370,  label: '200 — CHEMICAL TREATMENT' },
          { x: 620,  label: '300 — SEDIMENTATION & FILTRATION' },
          { x: 940,  label: '400 — CLEAR WELL & DISTRIBUTION' },
        ].map(({ x, label }) => (
          <text key={label} x={x} y={22} fill="#1e3a5c" fontSize={10}
                fontFamily="monospace" fontWeight={700} textAnchor="start">
            {label}
          </text>
        ))}
        {/* Area dividers */}
        {[365, 615, 935].map(x => (
          <line key={x} x1={x} y1={30} x2={x} y2={VH - 20}
                stroke="#1e2d42" strokeWidth={1} strokeDasharray="4 4" />
        ))}

        {/* ══════════════ PIPES ══════════════ */}

        {/* Source → Wet Well */}
        <Pipe d={`M 42 ${PIPE_Y} H 130`} flowActive={true} flowSlow />

        {/* Wet Well bottom → Pump headers */}
        <Pipe d={`M 200 390 V 420 H 250`} flowActive={rawPumpsOn} />

        {/* PMP-101 discharge → merge */}
        <Pipe d={`M 320 370 H 360 V ${PIPE_Y}`} flowActive={pmp101On} />
        {/* PMP-102 discharge → merge */}
        <Pipe d={`M 320 430 H 360 V ${PIPE_Y}`} flowActive={pmp102On} />

        {/* Merge → Treatment */}
        <Pipe d={`M 360 ${PIPE_Y} H 580`} flowActive={rawPumpsOn} />

        {/* Treatment → Sedimentation */}
        <Pipe d={`M 580 ${PIPE_Y} H 640`} flowActive={rawPumpsOn} />

        {/* Sed tank inlet pipe */}
        <Pipe d={`M 640 ${PIPE_Y} H 670`} flowActive={rawPumpsOn} />

        {/* Sed tank outlet → filter → clear well */}
        <Pipe d={`M 800 ${PIPE_Y} H 900`} flowActive={rawPumpsOn} />

        {/* Filtration loop (down to filter box and back) */}
        <Pipe d={`M 760 ${PIPE_Y} V 440 H 860 V ${PIPE_Y}`} flowActive={rawPumpsOn} />

        {/* Clear well → distribution pumps */}
        <Pipe d={`M 1060 ${PIPE_Y} H 1110`} flowActive={distOn || rawPumpsOn} />

        {/* PMP-401 → merge */}
        <Pipe d={`M 1180 265 H 1220 V ${PIPE_Y}`} flowActive={pmp401On} />
        {/* PMP-402 → merge */}
        <Pipe d={`M 1180 340 H 1220 V ${PIPE_Y}`} flowActive={pmp402On} />

        {/* Distribution header */}
        <Pipe d={`M 1220 ${PIPE_Y} H 1420`} flowActive={distOn} />

        {/* ══════════════ AREA 100 — INTAKE ══════════════ */}

        {/* River source symbol */}
        <g>
          <circle cx={30} cy={PIPE_Y} r={20} fill="#0a1628" stroke="#1e3a5c" strokeWidth={2} />
          <text x={30} y={PIPE_Y - 5} textAnchor="middle" fill="#4a90a4" fontSize={8} fontFamily="monospace">RIVER</text>
          <text x={30} y={PIPE_Y + 6} textAnchor="middle" fill="#4a90a4" fontSize={8} fontFamily="monospace">SRC</text>
        </g>

        {/* FIT-101 — Intake flow */}
        <Instrument cx={90} cy={245} id="FIT-101" value={v('FIT-101')} unit="L/min"
          alarms={alarms} lineX2={90} lineY2={PIPE_Y} />

        {/* VLV-101 — Intake valve */}
        <Valve cx={130} cy={PIPE_Y} open={v('VLV-101') > 20}
          isModulating pct={v('VLV-101')}
          label="VLV-101" onClick={() => openControl('VLV-101')} />

        {/* Pipe from VLV-101 to wet well */}
        <Pipe d={`M 145 ${PIPE_Y} H 160`} flowActive={v('VLV-101') > 20} />

        {/* Wet Well tank */}
        <Tank x={160} y={175} w={80} h={215} level={v('LIT-101')}
          hihi={tags['LIT-101']?.hihi} hi={tags['LIT-101']?.hi}
          lo={tags['LIT-101']?.lo} lolo={tags['LIT-101']?.lolo}
          label="WET WELL" tagId="LIT-101" alarms={alarms} />

        {/* LIT-101 */}
        <Instrument cx={265} cy={240} id="LIT-101" value={v('LIT-101')} unit="%"
          alarms={alarms} lineX2={240} lineY2={280} />

        {/* Raw water pumps */}
        <Pump cx={290} cy={370} running={pmp101On} fault={v('PMP-101') === 2}
          label="PMP-101" onClick={() => openControl('PMP-101')} />
        <Pump cx={290} cy={430} running={pmp102On} fault={v('PMP-102') === 2}
          label="PMP-102" onClick={() => openControl('PMP-102')} />

        {/* Pump inlet pipes from wet well */}
        <Pipe d="M 250 370 H 272" flowActive={pmp101On} />
        <Pipe d="M 250 430 H 272" flowActive={pmp102On} />

        {/* ══════════════ AREA 200 — CHEMICAL TREATMENT ══════════════ */}

        {/* AIT-201 — pH */}
        <Instrument cx={400} cy={370} id="AIT-201" value={v('AIT-201')} unit="pH"
          alarms={alarms} lineX2={420} lineY2={PIPE_Y} />

        {/* AIT-202 — Turbidity */}
        <Instrument cx={480} cy={370} id="AIT-202" value={v('AIT-202')} unit="NTU"
          alarms={alarms} lineX2={490} lineY2={PIPE_Y} />

        {/* AIT-203 — Post coag pH */}
        <Instrument cx={560} cy={370} id="AIT-203" value={v('AIT-203')} unit="pH"
          alarms={alarms} lineX2={565} lineY2={PIPE_Y} />

        {/* DOS-201 — Coagulant dosing */}
        <DosingPoint x={430} y={PIPE_Y - 10} fromY={200}
          label="DOS-201" running={v('PMP-201') === 1}
          value={v('DOS-201')} unit="mL/m"
          onClick={() => openControl('DOS-201')} />

        {/* DOS-202 — Chlorine dosing */}
        <DosingPoint x={510} y={PIPE_Y - 10} fromY={200}
          label="DOS-202" running={v('PMP-202') === 1}
          value={v('DOS-202')} unit="mL/m"
          onClick={() => openControl('DOS-202')} />

        {/* ══════════════ AREA 300 — SEDIMENTATION & FILTRATION ══════════════ */}

        {/* FIT-301 */}
        <Instrument cx={655} cy={240} id="FIT-301" value={v('FIT-301')} unit="L/min"
          alarms={alarms} lineX2={670} lineY2={PIPE_Y} />

        {/* Sedimentation tank */}
        <Tank x={670} y={145} w={130} h={265} level={v('LIT-301')}
          hihi={tags['LIT-301']?.hihi} hi={tags['LIT-301']?.hi}
          lo={tags['LIT-301']?.lo} lolo={tags['LIT-301']?.lolo}
          label="SED. TANK" tagId="LIT-301" alarms={alarms} />

        {/* LIT-301 */}
        <Instrument cx={822} cy={250} id="LIT-301" value={v('LIT-301')} unit="%"
          alarms={alarms} lineX2={800} lineY2={280} />

        {/* AIT-301 — Settled turbidity */}
        <Instrument cx={822} cy={340} id="AIT-301" value={v('AIT-301')} unit="NTU"
          alarms={alarms} lineX2={800} lineY2={PIPE_Y} />

        {/* Filter box */}
        <g>
          <rect x={763} y={430} width={100} height={60} rx={4}
                fill="#0a1628" stroke="#2a4a6e" strokeWidth={1.5} />
          <text x={813} y={455} textAnchor="middle" fill="#4a90a4" fontSize={9} fontFamily="monospace">RAPID</text>
          <text x={813} y={467} textAnchor="middle" fill="#4a90a4" fontSize={9} fontFamily="monospace">FILTER</text>
          {/* Media hatch lines */}
          {[0, 1, 2, 3].map(i => (
            <line key={i} x1={763} y1={476 + i * 4} x2={863} y2={476 + i * 4}
                  stroke="#1e3a5c" strokeWidth={1} />
          ))}
        </g>

        {/* PDT-301 */}
        <Instrument cx={880} cy={460} id="PDT-301" value={v('PDT-301')} unit="kPa"
          alarms={alarms} showLine={false} />

        {/* VLV-301 — Backwash valve */}
        <Valve cx={813} cy={520} open={v('VLV-301') === 1}
          label="VLV-301" onClick={() => openControl('VLV-301')} />

        {/* Backwash pipe going down */}
        {v('VLV-301') === 1 && (
          <line x1={813} y1={540} x2={813} y2={580}
                stroke="#22d3ee" strokeWidth={3} className="pipe-flow" opacity={0.5} />
        )}
        <text x={813} y={595} textAnchor="middle" fill="#1e3a5c" fontSize={8} fontFamily="monospace">
          {v('VLV-301') === 1 ? 'BACKWASH ACTIVE' : 'DRAIN'}
        </text>

        {/* ══════════════ AREA 400 — CLEAR WELL & DISTRIBUTION ══════════════ */}

        {/* Clear Well tank */}
        <Tank x={940} y={130} w={120} h={285} level={v('LIT-401')}
          hihi={tags['LIT-401']?.hihi} hi={tags['LIT-401']?.hi}
          lo={tags['LIT-401']?.lo} lolo={tags['LIT-401']?.lolo}
          label="CLEAR WELL" tagId="LIT-401" alarms={alarms} />

        {/* LIT-401 */}
        <Instrument cx={1083} cy={230} id="LIT-401" value={v('LIT-401')} unit="%"
          alarms={alarms} lineX2={1060} lineY2={270} />

        {/* AIT-401 — Residual chlorine */}
        <Instrument cx={990} cy={100} id="AIT-401" value={v('AIT-401')} unit="mg/L"
          alarms={alarms} lineX2={990} lineY2={130} />

        {/* Distribution pumps */}
        <Pump cx={1150} cy={265} running={pmp401On} fault={v('PMP-401') === 2}
          label="PMP-401" onClick={() => openControl('PMP-401')} />
        <Pump cx={1150} cy={340} running={pmp402On} fault={v('PMP-402') === 2}
          label="PMP-402" onClick={() => openControl('PMP-402')} />

        {/* Inlet pipes to dist pumps */}
        <Pipe d="M 1110 265 H 1132" flowActive={pmp401On || rawPumpsOn} />
        <Pipe d="M 1110 340 H 1132" flowActive={pmp402On || rawPumpsOn} />

        {/* Distribution valve */}
        <Valve cx={1255} cy={PIPE_Y} open={v('VLV-401') > 20}
          isModulating pct={v('VLV-401')}
          label="VLV-401" onClick={() => openControl('VLV-401')} />

        {/* FIT-401 */}
        <Instrument cx={1300} cy={240} id="FIT-401" value={v('FIT-401')} unit="L/min"
          alarms={alarms} lineX2={1310} lineY2={PIPE_Y} />

        {/* PIT-401 */}
        <Instrument cx={1380} cy={240} id="PIT-401" value={v('PIT-401')} unit="bar"
          alarms={alarms} lineX2={1390} lineY2={PIPE_Y} />

        {/* Distribution network arrow */}
        <polygon points={`${VW - 18},${PIPE_Y - 8} ${VW - 2},${PIPE_Y} ${VW - 18},${PIPE_Y + 8}`}
                 fill={distOn ? '#22d3ee' : '#1e3a5c'} />
        <text x={VW - 20} y={PIPE_Y + 30} textAnchor="end"
              fill="#2a4a6e" fontSize={9} fontFamily="monospace">
          DISTRIBUTION NETWORK
        </text>

        {/* ── Legend ── */}
        <g transform={`translate(20, ${VH - 60})`}>
          <rect width={320} height={48} rx={4} fill="#0a1628" stroke="#1e2d42" strokeWidth={1} />
          <text x={8} y={14} fill="#475569" fontSize={9} fontFamily="monospace" fontWeight={700}>LEGEND</text>
          {[
            { x: 8,   color: '#10b981', label: 'Pump Running' },
            { x: 95,  color: '#64748b', label: 'Pump Stopped' },
            { x: 182, color: '#ef4444', label: 'Fault / Hi-Hi' },
            { x: 8,   color: '#f59e0b', label: 'Warning', row: 2 },
            { x: 95,  color: '#22d3ee', label: 'Flow / Normal', row: 2 },
            { x: 182, color: '#1e3a5c', label: 'No Flow', row: 2 },
          ].map(({ x, color, label, row = 1 }) => (
            <g key={label} transform={`translate(${x}, ${row === 1 ? 20 : 34})`}>
              <rect width={10} height={7} rx={2} fill={color} />
              <text x={13} y={7} fill="#64748b" fontSize={8} fontFamily="monospace">{label}</text>
            </g>
          ))}
        </g>

        {/* Click hint */}
        <text x={VW - 10} y={VH - 10} textAnchor="end"
              fill="#1e3a5c" fontSize={9} fontFamily="monospace">
          Click equipment to control
        </text>
      </svg>

      {/* Control dialog */}
      {controlTarget && (
        <ControlDialog
          target={controlTarget}
          onClose={() => setControlTarget(null)}
          onSend={(tagId, value) => {
            onSendCommand(tagId, value);
            setControlTarget(null);
          }}
        />
      )}
    </div>
  );
}
