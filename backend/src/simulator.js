/**
 * simulator.js
 * ──────────────────────────────────────────────────────────────────────────────
 * Physics-based process simulator for the Water Treatment Plant.
 *
 * The plant models the following process stages:
 *
 *   [River Source] → [Intake Wet Well] → [Raw Water Pumps]
 *       → [Coagulation / Chemical Dosing]
 *       → [Sedimentation Tank]
 *       → [Rapid Sand Filter]
 *       → [Clear Well] → [Distribution Pumps] → [Network]
 *
 * Simulation time-step: 1 second (real-time)
 * Tank volumes are scaled so level changes are visually interesting
 * (1 % level change ≈ 5-10 seconds at typical flow imbalance).
 *
 * Automatic control loops (mimicking basic PLC ladder logic):
 *   • Intake pump duty/standby on wet-well level
 *   • Distribution pump duty/standby on clear-well level
 *   • Filter auto-backwash on differential pressure hi alarm
 */

class ProcessSimulator {
  constructor(liveTags) {
    this.tags = liveTags;   // Reference to the shared live tag map

    // ── Internal process state (not directly mapped to tags) ─────────────────
    this.state = {
      // Tank liquid volumes (litres) — scaled for simulator speed
      wetWellVol:   10_000,   // capacity
      sedTankVol:   40_000,
      clearWellVol: 80_000,

      wetWellLiq:   6_500,    // current fill (65 %)
      sedTankLiq:  22_000,    //               55 %
      clearWellLiq: 57_600,   //               72 %

      // Raw source inflow (L/min) — slow random walk with diurnal tendency
      sourceInflow:  800,
      inflowDrift:     0,

      // Chemistry
      rawPH:          7.2,
      rawTurbidity:  12.0,
      settledTurbidity: 3.5,
      chlorineResidual: 0.8,

      // Filter fouling
      filterDP:        18,    // kPa
      filterRuntime:    0,    // minutes since last backwash

      // Backwash state
      backwashActive:  false,
      backwashTimer:    0,    // seconds remaining

      // Pump ramp-up simulation (avoid instantaneous transitions)
      pmp101RampFlow:   0,
      pmp102RampFlow:   0,
      pmp401RampFlow:   0,
      pmp402RampFlow:   0,
    };

    this._tick = this._tick.bind(this);
    this._interval = null;
    this.listeners = [];   // callbacks invoked after each tick
  }

  // ── Public API ─────────────────────────────────────────────────────────────

  start() {
    this._interval = setInterval(this._tick, 1000);
    console.log('[Simulator] Started (1 Hz)');
  }

  stop() {
    clearInterval(this._interval);
    console.log('[Simulator] Stopped');
  }

  onTick(fn) {
    this.listeners.push(fn);
  }

  /** Accept a control command from the operator / HMI */
  applyCommand(tagId, value) {
    if (!this.tags[tagId]) return false;
    const tag = this.tags[tagId];
    // Clamp to valid range
    if (tag.min !== null && tag.max !== null) {
      value = Math.max(tag.min, Math.min(tag.max, value));
    }
    tag.value = value;
    console.log(`[Simulator] Command: ${tagId} = ${value}`);
    return true;
  }

  // ── Internal simulation tick (every 1 second) ──────────────────────────────

  _tick() {
    const dt = 1 / 60; // Δt in minutes (1 second)
    const s  = this.state;
    const t  = this.tags;

    // ── 1. Source inflow — slow random walk + gentle diurnal sine ─────────────
    s.inflowDrift += (Math.random() - 0.5) * 2;
    s.inflowDrift  = Math.max(-250, Math.min(250, s.inflowDrift));
    const hour = new Date().getHours() + new Date().getMinutes() / 60;
    const diurnal = Math.sin((hour - 6) * Math.PI / 12) * 100; // peaks at 18:00
    s.sourceInflow = Math.max(350, Math.min(1050, 720 + diurnal + s.inflowDrift));

    // ── 2. Raw water pump flow ramps ──────────────────────────────────────────
    const PUMP_RATED = 520; // L/min rated flow per pump
    const RAMP_RATE  = 30;  // L/min per second ramp

    s.pmp101RampFlow = this._ramp(s.pmp101RampFlow, t['PMP-101'].value === 1 ? PUMP_RATED : 0, RAMP_RATE);
    s.pmp102RampFlow = this._ramp(s.pmp102RampFlow, t['PMP-102'].value === 1 ? PUMP_RATED : 0, RAMP_RATE);

    const vlv101 = t['VLV-101'].value / 100;
    const rawPumpOut = (s.pmp101RampFlow + s.pmp102RampFlow) * vlv101;

    // ── 3. Wet well level ─────────────────────────────────────────────────────
    const wwNet = s.sourceInflow - rawPumpOut;
    s.wetWellLiq += wwNet * dt;
    s.wetWellLiq = Math.max(0, Math.min(s.wetWellVol, s.wetWellLiq));
    const wetWellLevel = (s.wetWellLiq / s.wetWellVol) * 100;

    // Auto-control: duty pump starts at 70 %, standby starts at 85 %,
    //               both stop at 40 %, standby stops at 55 %.
    if (t['PMP-101'].value !== 2) { // not faulted
      if (wetWellLevel > 70 && t['PMP-101'].value === 0) t['PMP-101'].value = 1;
      if (wetWellLevel < 40 && t['PMP-101'].value === 1) t['PMP-101'].value = 0;
    }
    if (t['PMP-102'].value !== 2) {
      if (wetWellLevel > 85 && t['PMP-102'].value === 0) t['PMP-102'].value = 1;
      if (wetWellLevel < 55 && t['PMP-102'].value === 1) t['PMP-102'].value = 0;
    }

    // ── 4. Chemical treatment ─────────────────────────────────────────────────
    // pH: raw water drifts, coagulant (alum) acidifies slightly
    s.rawPH += (Math.random() - 0.5) * 0.03;
    s.rawPH += (7.0 - s.rawPH) * 0.001;                          // mean-revert to 7.0
    const alumEffect = (t['DOS-201'].value / 100) * 0.002;       // alum acidifies
    s.rawPH -= alumEffect;
    s.rawPH = Math.max(5.5, Math.min(9.5, s.rawPH));

    // Turbidity: random walk + slow mean-reversion
    s.rawTurbidity += (Math.random() - 0.5) * 1.5;
    s.rawTurbidity += (14 - s.rawTurbidity) * 0.002;
    s.rawTurbidity = Math.max(1, Math.min(200, s.rawTurbidity));

    // Turbidity removal by coagulant: higher dose → better removal
    const removalEff = Math.min(0.97, t['DOS-201'].value / 200 * 0.85 + 0.50);
    const targetSettled = s.rawTurbidity * (1 - removalEff);
    s.settledTurbidity += (targetSettled - s.settledTurbidity) * 0.01;
    s.settledTurbidity = Math.max(0.1, s.settledTurbidity);

    // Post-coag pH ≈ raw pH + slight alkali buffer from lime
    const postCoagPH = s.rawPH + (t['DOS-201'].value > 0 ? 0.05 : 0);

    // ── 5. Sedimentation tank level ───────────────────────────────────────────
    const treatmentOut = rawPumpOut * 0.99; // tiny evaporation loss
    const sedNet = rawPumpOut - treatmentOut;
    s.sedTankLiq += sedNet * dt;
    s.sedTankLiq = Math.max(0, Math.min(s.sedTankVol, s.sedTankLiq));

    // Sed tank level naturally stays ~constant if inflow≈outflow; add slow drift
    s.sedTankLiq += (s.sedTankVol * 0.55 - s.sedTankLiq) * 0.0002;

    // ── 6. Filter differential pressure ──────────────────────────────────────
    s.filterRuntime += dt;
    if (!s.backwashActive) {
      // DP increases proportional to flow and filter age
      const foulingRate = (treatmentOut / 1000) * 0.015;
      s.filterDP += foulingRate * dt;
      s.filterDP = Math.min(92, s.filterDP);

      // Auto-backwash triggers when DP exceeds HI-HI (80 kPa)
      if (s.filterDP >= 80) {
        this._startBackwash();
      }
    } else {
      // Backwash: DP drops rapidly, timer countdown
      s.filterDP -= 0.8;
      s.filterDP  = Math.max(4, s.filterDP);
      s.backwashTimer -= 1;
      if (s.backwashTimer <= 0) {
        this._stopBackwash();
      }
    }

    // ── 7. Clear well level ───────────────────────────────────────────────────
    s.pmp401RampFlow = this._ramp(s.pmp401RampFlow, t['PMP-401'].value === 1 ? PUMP_RATED : 0, RAMP_RATE);
    s.pmp402RampFlow = this._ramp(s.pmp402RampFlow, t['PMP-402'].value === 1 ? PUMP_RATED : 0, RAMP_RATE);

    const vlv401 = t['VLV-401'].value / 100;
    const distOut = (s.pmp401RampFlow + s.pmp402RampFlow) * vlv401;

    const cwNet = treatmentOut - distOut;
    s.clearWellLiq += cwNet * dt;
    s.clearWellLiq = Math.max(0, Math.min(s.clearWellVol, s.clearWellLiq));
    const clearWellLevel = (s.clearWellLiq / s.clearWellVol) * 100;

    // Auto-control: duty pump on at 60 %, standby at 75 %, off at 50 %, standby off at 65 %
    if (t['PMP-401'].value !== 2) {
      if (clearWellLevel > 60 && t['PMP-401'].value === 0) t['PMP-401'].value = 1;
      if (clearWellLevel < 50 && t['PMP-401'].value === 1) t['PMP-401'].value = 0;
    }
    if (t['PMP-402'].value !== 2) {
      if (clearWellLevel > 75 && t['PMP-402'].value === 0) t['PMP-402'].value = 1;
      if (clearWellLevel < 65 && t['PMP-402'].value === 1) t['PMP-402'].value = 0;
    }

    // ── 8. Chlorine residual ──────────────────────────────────────────────────
    const dosingRate = t['DOS-202'].value;
    const flowRate   = Math.max(1, distOut);
    const targetCl   = (dosingRate / flowRate) * 25; // simplified dose-response
    s.chlorineResidual += (targetCl - s.chlorineResidual) * 0.005;
    s.chlorineResidual += (Math.random() - 0.5) * 0.03;
    s.chlorineResidual  = Math.max(0, Math.min(5.0, s.chlorineResidual));

    // ── 9. Distribution pressure (pump affinity law) ───────────────────────────
    const distPressure = (distOut > 10)
      ? 1.5 + (distOut / PUMP_RATED / 2) * 4.5 + (Math.random() - 0.5) * 0.04
      : 0.2;

    // ── 10. Push updated values into the live tag map ─────────────────────────
    const now = Date.now();

    const updates = {
      'FIT-101': this._noise(s.sourceInflow, 5),
      'LIT-101': wetWellLevel,
      'AIT-201': s.rawPH,
      'AIT-202': s.rawTurbidity,
      'AIT-203': postCoagPH,
      'LIT-301': (s.sedTankLiq / s.sedTankVol) * 100,
      'FIT-301': this._noise(treatmentOut, 8),
      'PDT-301': this._noise(s.filterDP, 0.4),
      'AIT-301': this._noise(s.settledTurbidity, 0.2),
      'LIT-401': clearWellLevel,
      'FIT-401': this._noise(distOut, 10),
      'PIT-401': distPressure,
      'AIT-401': s.chlorineResidual,
    };

    for (const [id, val] of Object.entries(updates)) {
      if (t[id]) {
        t[id].value     = parseFloat(val.toFixed(3));
        t[id].quality   = 'GOOD';
        t[id].timestamp = now;
      }
    }

    // VLV-301 status mirrors backwash state
    t['VLV-301'].value = s.backwashActive ? 1 : 0;

    // Notify listeners
    this.listeners.forEach(fn => fn(this.tags));
  }

  // ── Helpers ────────────────────────────────────────────────────────────────

  _ramp(current, target, rate) {
    if (Math.abs(target - current) <= rate) return target;
    return current + Math.sign(target - current) * rate;
  }

  _noise(value, sigma) {
    return value + (Math.random() - 0.5) * sigma * 2;
  }

  _startBackwash() {
    if (this.state.backwashActive) return;
    this.state.backwashActive = true;
    this.state.backwashTimer  = 120; // 120-second backwash cycle
    this.tags['VLV-301'].value = 1;
    console.log('[Simulator] Auto-backwash STARTED (DP limit reached)');
  }

  _stopBackwash() {
    this.state.backwashActive  = false;
    this.state.filterRuntime   = 0;
    this.tags['VLV-301'].value = 0;
    console.log('[Simulator] Auto-backwash COMPLETE');
  }
}

module.exports = ProcessSimulator;
