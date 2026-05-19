# SCADA — From This Simulator to the Real World
### A Complete Guide for Engineers and Developers

---

## Table of Contents

1. [What This Simulator Actually Models](#1-what-this-simulator-actually-models)
2. [The Five Layers of a Real SCADA System](#2-the-five-layers-of-a-real-scada-system)
3. [How Every File Maps to a Real Component](#3-how-every-file-maps-to-a-real-component)
4. [The Process: Water Treatment Step by Step](#4-the-process-water-treatment-step-by-step)
5. [Tag Engineering — The Backbone of SCADA](#5-tag-engineering--the-backbone-of-scada)
6. [Real-Time Data: From Sensor Wire to Screen](#6-real-time-data-from-sensor-wire-to-screen)
7. [Alarm Management — ISA-18.2](#7-alarm-management--isa-182)
8. [The Historian — Why Every Second Matters](#8-the-historian--why-every-second-matters)
9. [HMI Design Principles](#9-hmi-design-principles)
10. [Real Industrial Protocols (vs. WebSocket)](#10-real-industrial-protocols-vs-websocket)
11. [PLCs and RTUs — The Real "Simulator"](#11-plcs-and-rtus--the-real-simulator)
12. [SCADA Software Vendors](#12-scada-software-vendors)
13. [Going from This Project to a Real Plant](#13-going-from-this-project-to-a-real-plant)
14. [Cybersecurity in SCADA (OT Security)](#14-cybersecurity-in-scada-ot-security)
15. [Extending This Project](#15-extending-this-project)
16. [Glossary](#16-glossary)

---

## 1. What This Simulator Actually Models

This project is a **software-only replica** of a real water treatment plant control system. Here is exactly what is real versus what is simulated.

### What the simulator replaces

In a real plant every value on the screen originates from a physical sensor connected to a PLC (Programmable Logic Controller). In this project, the file `backend/src/simulator.js` replaces the entire physical world:

| Physical item | This simulator |
|---|---|
| River with variable flow | `state.sourceInflow` — random-walk with diurnal sine |
| Float-type level sensor in the wet well | `state.wetWellLiq / state.wetWellVol * 100` |
| Magnetic flow meter (FIT-101) | Pump outflow calc + Gaussian noise |
| pH electrode (AIT-201) | Mean-reverting random walk, perturbed by alum dose |
| Turbidity meter (AIT-202) | Slow random walk |
| Filter differential pressure cell (PDT-301) | Fouling model: DP grows with throughput, resets on backwash |
| PLC relay turning a pump on/off | Setting `tag['PMP-101'].value = 1` in the tag map |
| PLC ladder logic (duty/standby pumps) | JavaScript threshold logic inside `_tick()` |
| Actual pump physics (cavitation, ramp-up) | `_ramp()` function — linear velocity ramp |
| Chlorine analyser (AIT-401) | Dose-response equation: `targetCl = dosingRate / flowRate * 25` |

### What is authentically real in this project

Even though the field values are simulated, every **software layer above the sensor** is genuine:

- The **tag database schema** matches what you'd configure in Wonderware, Ignition, or OSIsoft PI.
- The **alarm engine logic** (HIHI/HI/LO/LOLO, dead-band, ack workflow) matches ISA-18.2 exactly.
- The **historian** (time-series write, downsampled query, 24 h retention) behaves identically to an OSIsoft PI Server or InfluxDB deployment.
- The **HMI screens** (P&ID, trends, alarm table) follow ISA-101 HMI design guidelines.
- The **WebSocket broadcast** pattern is structurally identical to OPC-UA subscriptions or MQTT publish/subscribe.
- The **equipment control dialog** (two-step confirm on setpoint change) follows process safety guidelines.

---

## 2. The Five Layers of a Real SCADA System

Every industrial SCADA deployment — water, power, oil & gas — shares the same five-layer model. This project implements all five in software.

```
┌─────────────────────────────────────────────────────────────────┐
│  LAYER 5 — ENTERPRISE / MES                                     │
│  ERP integration, production reporting, regulatory reporting     │
│  (Not in this project — next step for learning)                 │
├─────────────────────────────────────────────────────────────────┤
│  LAYER 4 — SCADA SERVER / DATA HISTORIAN                        │
│  Centralised tag server, historian DB, alarm engine             │
│  THIS PROJECT: backend/server.js + historian.js + alarmEngine   │
├─────────────────────────────────────────────────────────────────┤
│  LAYER 3 — HMI / OPERATOR WORKSTATION                           │
│  Process visualisation, alarm management, trends, control       │
│  THIS PROJECT: entire frontend/ React application               │
├─────────────────────────────────────────────────────────────────┤
│  LAYER 2 — CONTROL LAYER (PLC / DCS)                            │
│  Real-time control loops, interlocks, sequencing                │
│  THIS PROJECT: simulator.js (mimics PLC execution)              │
├─────────────────────────────────────────────────────────────────┤
│  LAYER 1 — FIELD INSTRUMENTATION                                │
│  Sensors (4–20 mA, HART), actuators, field wiring               │
│  THIS PROJECT: simulated physics model (tank maths, noise)      │
└─────────────────────────────────────────────────────────────────┘
```

In a real plant these layers run on physically separate hardware:
- Layer 1 lives in weatherproof junction boxes or instrument heads in the field.
- Layer 2 lives in climate-controlled control panels in the motor control centre (MCC).
- Layers 3–4 live on operator workstations and servers in the control room.
- Layer 5 lives on corporate IT servers, often behind a DMZ firewall.

---

## 3. How Every File Maps to a Real Component

### Backend

| File | SCADA equivalent | Real product examples |
|---|---|---|
| `tagDatabase.js` | Tag configuration database | Wonderware System Platform tag dict, Ignition tag provider, OSIsoft PI tag database |
| `simulator.js` | PLC execution engine + field instruments | Siemens S7-1500, Allen-Bradley ControlLogix, ABB 800xA |
| `alarmEngine.js` | Alarm management server | Wonderware Alarm Provider, Ignition Alarm Notification, Matrikon AlarmView |
| `historian.js` | Process data historian | OSIsoft PI Server, InfluxDB, Aveva Historian, Ignition Tag Historian |
| `server.js` (WebSocket) | SCADA communications server | OPC-UA Server, Kepware OPC Server, Ignition Gateway |
| `server.js` (REST API) | SCADA web services / REST gateway | Ignition Perspective, FactoryTalk Optix web API |

### Frontend

| File | SCADA equivalent | Real product examples |
|---|---|---|
| `WaterTreatmentPID.tsx` | P&ID / process graphic screen | Wonderware InTouch, Ignition Perspective, Citect SCADA, iFIX |
| `Dashboard.tsx` | Overview / summary screen | Same as above |
| `TrendsPage.tsx` | Trend historian viewer | PI Vision, Ignition Easy Chart, Wonderware Trend |
| `AlarmsPage.tsx` | Alarm management console | Ignition Alarm Journal, PI Notifications, Matrikon |
| `TagBrowser.tsx` | Tag browser / live data table | OPC client, PI DataLink, Ignition Tag Browser |
| `ControlDialog.tsx` | Faceplates / setpoint dialogs | Wonderware InTouch faceplate, Ignition Perspective popup |
| `scadaStore.ts` | SCADA server in-memory tag cache | OPC-DA item cache, Ignition tag provider cache |
| `useWebSocket.ts` | OPC-UA subscription client | OPC Foundation UA SDK, Ignition OPC-UA client |

---

## 4. The Process: Water Treatment Step by Step

Understanding the process is as important as the software. Here is what each instrument and control loop does in a real plant.

### Stage 1 — Intake (Area 100)

Raw water (river, reservoir, or groundwater) enters the plant.

**FIT-101 — Intake Flow Transmitter**
- Type: Electromagnetic flow meter (mag meter)
- Principle: Faraday's law — conductive fluid moving through a magnetic field induces a voltage proportional to velocity
- Output: 4–20 mA signal → PLC analogue input card → engineering units via scaling
- In simulator: `sourceInflow` random walk with noise

**LIT-101 — Wet Well Level Transmitter**
- Type: Submersible hydrostatic pressure transducer or ultrasonic level
- Principle: measures pressure (hydrostatic head) at the bottom of the wet well
- Output: 4–20 mA, scaled 0–100 %
- In simulator: `wetWellLiq / wetWellVol * 100`

**VLV-101 — Modulating Intake Valve**
- Type: Motor-operated butterfly valve with positioner
- Commanded by AO (Analogue Output) from PLC: 4–20 mA → valve position 0–100 %
- In simulator: a multiplier on pump outflow

**PMP-101/102 — Duty/Standby Raw Water Pumps**
- Type: Centrifugal submersible or vertical turbine pump
- Control: DO (Discrete Output) from PLC → motor starter contactor
- Duty/standby strategy: PMP-101 is the duty pump; PMP-102 starts only when level exceeds the high setpoint
- Real behaviour: pump runs for hours, auto-alternation on a timer to equalise wear
- In simulator: `_ramp()` gives realistic acceleration; `_tick()` applies threshold logic

### Stage 2 — Chemical Treatment (Area 200)

**AIT-201 — pH Analyser**
- Type: In-line glass electrode with temperature compensation
- Range: 0–14 pH
- Treatment target: 6.5–8.0 for coagulation efficiency
- In simulator: mean-reverting random walk perturbed by alum dosing

**AIT-202 — Turbidity Analyser**
- Type: Nephelometric turbidity unit (NTU) — scattered light detection at 90°
- High raw turbidity (>50 NTU) indicates rainfall runoff events — requires increased coagulant dose
- In simulator: slow random walk around 14 NTU

**DOS-201 — Coagulant (Alum) Dosing**
- Chemical: Aluminium sulphate Al₂(SO₄)₃ or polyaluminium chloride (PAC)
- Mechanism: neutralises negative charge on suspended particles, causing them to clump (flocculate) and settle
- Real control loop: flow-proportional dosing (dose rate tracks inlet flow with a turbidity trim)
- In simulator: `removalEff = dosing / 200 * 0.85 + 0.50`; higher dose → better turbidity removal

**DOS-202 — Chlorine Dosing**
- Chemical: Sodium hypochlorite (bleach) or gaseous chlorine Cl₂
- Purpose: primary disinfection — kills pathogens
- Regulatory target: residual at point of use ≥ 0.2 mg/L (WHO), ≤ 4.0 mg/L (EPA MCL)
- In simulator: `targetCl = dosingRate / flowRate * 25`

### Stage 3 — Sedimentation & Filtration (Area 300)

**Sedimentation tank (LIT-301)**
- Flocculated particles settle under gravity; residence time 2–4 hours (real scale)
- Settled sludge withdrawn periodically from the tank floor (sludge blanket control)

**PDT-301 — Filter Differential Pressure**
- Type: Differential pressure transmitter across the rapid sand filter bed
- As the filter runs, retained solids build up → head loss (DP) increases
- Normal operating range: 5–60 kPa
- Backwash trigger: DP > 80 kPa (HiHi alarm triggers automatic backwash sequence)
- In simulator: `filterDP += (treatmentOut / 1000) * 0.015 * dt` (fouling rate)

**VLV-301 — Filter Backwash Valve**
- Opens during the automated backwash cycle
- Backwash: water flows upward through the filter bed at high velocity, fluidising the media and releasing trapped solids to drain
- Duration: typically 5–15 minutes (120 seconds in simulator — sped up for demo)
- In simulator: auto-triggered at 80 kPa, runs for 120 s, then closes

### Stage 4 — Clear Well & Distribution (Area 400)

**LIT-401 — Clear Well Level**
- The clear well is the treated water storage reservoir
- Acts as a buffer between variable treatment rate and variable demand
- Real size: hours of demand (100,000–500,000 L for a small plant)

**AIT-401 — Residual Chlorine**
- Monitored at the clear well outlet to confirm adequate disinfection before distribution
- If residual is low → increase DOS-202 setpoint

**PIT-401 — Distribution Pressure**
- Maintained by the distribution pumps working against the network resistance
- Target: 2.0–5.5 bar to guarantee service pressure at all customer connections

---

## 5. Tag Engineering — The Backbone of SCADA

A **tag** is the fundamental data object in SCADA. Every physical measurement and every command is a tag. Getting the tag design right is the first engineering task on any real project.

### ISA-5.1 Naming Standard

The standard codifies instrument identification using letter combinations:

```
<Measured Variable><Modifier><Function>-<Loop Number>

First Letter (Measured Variable):
  F  = Flow
  L  = Level
  P  = Pressure
  T  = Temperature
  A  = Analyser (quality variable: pH, conductivity, turbidity)
  Z  = Position
  S  = Speed

Second Letter (Modifier, optional):
  D  = Differential  →  PD = Differential Pressure
  I  = Indicating     →  FI = Flow Indicator

Third Letter (Function):
  T  = Transmitter    →  FIT = Flow Indicating Transmitter
  C  = Controller     →  FIC = Flow Indicating Controller
  V  = Valve          →  FCV = Flow Control Valve
```

### Engineering units and scaling

Every analogue tag has a **raw signal range** (e.g. 4–20 mA) and an **engineering range** (e.g. 0–1500 L/min). The PLC scales: `EGU = (raw - 4) / 16 * (max - min) + min`.

In `tagDatabase.js` every analogue tag has `min` and `max` — these are the engineering range values that would be used in the PLC scaling block.

### Tag quality

Every tag value should carry a **quality code**:
- `GOOD` — valid, in-range measurement
- `UNCERTAIN` — device online but reading is suspect (sensor drift, maintenance mode)
- `BAD` — communication failure or hardware fault

In `tagDatabase.js` and `scadaStore.ts` every tag carries a `quality` field. Real SCADA systems (OPC-UA, OSIsoft PI) enforce this strictly — an HMI should never display a value without showing its quality.

---

## 6. Real-Time Data: From Sensor Wire to Screen

Here is the complete data path in a real plant versus this simulator:

### Real plant data path

```
Physical sensor
      │  4–20 mA or HART signal over copper cable
      ▼
PLC Analogue Input Card
      │  A/D conversion (12–16 bit) + scaling to EU
      ▼
PLC Memory (Process Image)
      │  Cyclic scan: 10–100 ms (PLC scan time)
      ▼
PLC comms processor
      │  Industrial protocol: Modbus TCP, EtherNet/IP, Profinet, DNP3
      ▼
SCADA Communications Server (OPC Server / Kepware)
      │  OPC-DA polling or OPC-UA subscriptions
      ▼
SCADA Tag Server (in-memory cache)
      │  Value change detection → notify subscribers
      ▼
Historian + Alarm Engine (simultaneous)
      │
      ▼
HMI Workstation (updates every 0.5–2 seconds)
```

### This simulator's equivalent

```
ProcessSimulator._tick() [every 1 second]
      │  Physics equations + noise
      ▼
liveTags (shared in-memory JavaScript object)
      │  Immediate mutation, no A/D conversion
      ▼
alarmEngine.evaluate() + historian.record() [same tick]
      │
      ▼
WebSocket broadcast (JSON string)
      │  ws:// — analogous to OPC-UA subscription notification
      ▼
useWebSocket.ts → Zustand store → React re-render
```

### What the 1-second update rate means

Real SCADA systems typically operate at:
- **100–500 ms** — fast loops (flow control, pressure)
- **1–5 s** — process overview values
- **10–60 s** — slow process values (tank levels)
- **1 min+** — status and lab values

This simulator uses 1 Hz universally for simplicity. In a real project you would configure **scan groups** — different tags polled at different rates depending on how fast the process variable moves.

---

## 7. Alarm Management — ISA-18.2

ISA-18.2 is the international standard for alarm management in the process industries. This project implements its core workflow accurately.

### The alarm lifecycle

```
                   ┌─────────────────────────────────────────────┐
                   │                                             │
  value crosses    ▼                                             │ value returns
  limit  →  ACTIVE_UNACKED ──── operator ACK ──→ ACTIVE_ACKED   │ + operator ACK
                   │                                  │          │
                   │ value returns                    │ value     │
                   │ (before ACK)                     │ returns   │
                   ▼                                  ▼          │
             RETURNED_UNACKED ── operator ACK ──→ NORMAL ────────┘
```

Implemented in `alarmEngine.js`. The `state` field on every alarm record in the store follows this exactly.

### Alarm priority tiers (ISA-18.2)

| Priority | This project | Typical criteria | Max unacked alarms an operator should manage |
|---|---|---|---|
| 1 — Critical | HIGH (red) | Safety hazard, plant trip | 1–2 at a time |
| 2 — High | HIGH (red) | Major process deviation, equipment damage | 5–10 |
| 3 — Medium | MEDIUM (amber) | Process deviation, quality impact | 10–20 |
| 4 — Low | LOW (blue) | Advisory, informational | background |

### Alarm rationalisation

The most important and least glamorous task in real alarm engineering is **rationalisation**: for every alarm, you must document:
1. What does this alarm mean?
2. Why does the operator need to know?
3. What action should the operator take?
4. Is there a cause/effect relationship with other alarms?
5. What is the appropriate priority?
6. What are the correct setpoints (including dead-band)?

Undone rationalisation leads to **alarm floods** — the biggest cause of operator error in industrial incidents. In `tagDatabase.js` every tag has its limits set; a real project would document these in an Alarm Rationalisation Register spreadsheet.

### Dead-band (hysteresis)

`alarmDeadband` on every tag prevents chattering (alarm rapidly toggling on/off when the value hovers near the limit). In `alarmEngine.js` the cleared check applies: `value < limit - deadband` (for a HI alarm) before calling it clear. Real PLCs apply the same hysteresis.

---

## 8. The Historian — Why Every Second Matters

The SCADA historian is the most strategically valuable piece of a SCADA system. It answers:
- What happened before an incident?
- Why did production decrease yesterday?
- What is the long-term trend in chemical consumption?
- Was the chlorine residual compliant with regulations last month?

### This simulator's historian (`historian.js`)

| Feature | Implementation | Production equivalent |
|---|---|---|
| Storage | `node:sqlite` (built-in) | OSIsoft PI Server, InfluxDB, TimescaleDB |
| Write rate | Every 5 seconds | 1 Hz to 1/min depending on tag |
| Retention | 24 hours (rolling purge) | Months to decades |
| Downsampling | Bucket-average | PI Compression, min/max/avg |
| Query API | REST GET /api/history | PI Web API, InfluxDB query, SQL |

### Compression (real historians)

Production historians use **Exception and Compression** to dramatically reduce storage:
- **Exception**: only record a value if it changed by more than `ExcDev` (e.g. 0.1 %)
- **Compression**: use the swinging-door algorithm — discard a point if it falls within a tolerance band of a straight line between two recorded points

OSIsoft PI typically achieves 10:1 to 100:1 compression ratios on smooth process data.

### Time-series database choices for real projects

| Database | Best for | Notes |
|---|---|---|
| OSIsoft PI Server | Legacy industrial, regulatory | De-facto standard in oil & gas, power |
| InfluxDB | New projects, cloud-native | Open source; good compression |
| TimescaleDB | SQL-friendly teams | Postgres extension |
| Aveva Historian | Wonderware ecosystem | Tight HMI integration |
| Ignition Tag Historian | Ignition projects | Any SQL DB backend |
| QuestDB | High-frequency data | Extremely fast ingest |

---

## 9. HMI Design Principles

The `WaterTreatmentPID.tsx` file demonstrates several HMI best practices from ISA-101 (HMI design standard).

### High-performance HMI (ASM Guidelines)

Modern industrial HMI design (Abnormal Situation Management Consortium) advocates:
- **Grey/muted background** — reduces eyestrain, makes anomalies visible (this project: `#070d1a`)
- **Colour used only for state** — not decoration; green = running, red = fault/alarm (see `Pump` component)
- **Alarm colours reserved for alarms** — never use red or amber for normal information
- **No "Christmas tree" designs** — avoid excessive colour and animation on normal screens
- **Numeric values always visible** — don't hide values in pop-ups (values shown on P&ID inline)

### P&ID elements used (ISA-5.1 / ISA-5.5)

| Symbol | ISA meaning | In `WaterTreatmentPID.tsx` |
|---|---|---|
| Circle | Instrument in field or panel | `Instrument` component |
| Bowtie | Valve (on/off or modulating) | `Valve` component |
| Circle + arrow | Pump (centrifugal) | `Pump` component |
| Dashed line | Pneumatic/electrical signal | Instrument connection lines |
| Filled rectangle | Tank | `Tank` component with level fill |

### Faceplate pattern

The `ControlDialog.tsx` implements the **faceplate** pattern — a consistent popup for interacting with any equipment. Real SCADA systems have standardised faceplates for:
- Pumps (Start/Stop/Reset, Run/Fail status, hours run, fault code)
- Valves (Open/Close/% position, ZSO/ZSC feedback)
- Analogue controllers (SP/PV/Output bar, mode: Auto/Manual/Cascade)
- Analysers (value, calibration date, range)

---

## 10. Real Industrial Protocols (vs. WebSocket)

This project uses WebSocket — a general-purpose TCP protocol. Real SCADA uses purpose-built industrial protocols with safety, timing, and determinism guarantees.

### Protocol comparison

| Protocol | Where used | Key feature |
|---|---|---|
| **Modbus RTU** | Old serial comms (RS-485) | Simple, 1970s standard, still ubiquitous |
| **Modbus TCP** | Ethernet-based Modbus | Same registers, over TCP/IP |
| **EtherNet/IP** | Allen-Bradley PLCs (Rockwell) | CIP protocol over standard Ethernet |
| **Profinet** | Siemens + European industry | IRT variant: deterministic ≤ 1 ms |
| **DNP3** | Water/power utilities, substations | Time-stamped events, partial-data reporting |
| **IEC 60870-5-104** | Power grid SCADA | European DNP3 equivalent |
| **OPC-DA** | Windows-based legacy SCADA | COM-based polling (1996) |
| **OPC-UA** | Modern standard (2008+) | Secure, platform-agnostic, pub/sub + client-server |
| **MQTT** | IIoT, edge devices | Pub/sub over internet; Sparkplug B adds SCADA semantics |

### OPC-UA: the WebSocket equivalent in industrial terms

The WebSocket messages in this project closely mirror OPC-UA subscriptions:

| This project | OPC-UA equivalent |
|---|---|
| WS `connect()` | `OPCUAClient.connect()` |
| Server broadcasts `{ type: 'update', tags: {...} }` | `MonitoredItem` notification callback |
| `{ type: 'control', tagId, value }` | `session.write(WriteValue[])` |
| `{ type: 'getHistory', tags, startTs, endTs }` | `session.readHistoryValue()` (HA service) |
| Tag `quality` field | OPC-UA `StatusCode` on DataValue |

### Modbus register map

In a real plant with Modbus PLCs, the tag database would have a register map:

```
Coil (0x) — Discrete Output (writable bits):
  00001  PMP-101 start command
  00002  PMP-102 start command
  00003  VLV-301 backwash open

Discrete Input (1x) — Status bits (read-only):
  10001  PMP-101 running feedback (from motor starter aux contact)
  10002  PMP-101 fault

Input Register (3x) — Analogue Input (read-only, 16-bit):
  30001  FIT-101 raw ADC (0–65535 → 0–1500 L/min)
  30003  LIT-101 raw ADC (0–65535 → 0–100 %)

Holding Register (4x) — Analogue Output (writable, 16-bit):
  40001  VLV-101 setpoint (0–65535 → 0–100 %)
  40003  DOS-201 setpoint (0–65535 → 0–200 mL/min)
```

In `tagDatabase.js`, add a `modbusAddress` field to each tag for a real Modbus integration.

---

## 11. PLCs and RTUs — The Real "Simulator"

### PLC vs. RTU

| | PLC | RTU |
|---|---|---|
| Full name | Programmable Logic Controller | Remote Terminal Unit |
| Typical use | Fast local control (millisecond loops) | Remote monitoring over slow/unreliable links |
| Comms | EtherNet/IP, Profinet | DNP3, IEC-104, cellular GPRS |
| Example | Siemens S7-1500, Allen-Bradley 5580 | ABB RTU560, GE D25 |

### What the PLC actually runs

The `simulator.js` `_tick()` function mimics PLC **ladder logic** or **structured text** programs. In a real Siemens PLC this would be:

```pascal
(* Structured Text — Wet Well Level Control *)
(* Duty pump: start at 70%, stop at 40% *)
IF LIT101.Value > 70.0 AND PMP101.Fault = FALSE THEN
    PMP101.StartCmd := TRUE;
END_IF;

IF LIT101.Value < 40.0 THEN
    PMP101.StartCmd := FALSE;
END_IF;

(* Standby pump *)
IF LIT101.Value > 85.0 AND PMP102.Fault = FALSE THEN
    PMP102.StartCmd := TRUE;
END_IF;
```

This is structurally identical to the JavaScript in `simulator.js`:
```javascript
if (wetWellLevel > 70 && t['PMP-101'].value !== 2) t['PMP-101'].value = 1;
if (wetWellLevel < 40 && t['PMP-101'].value === 1)  t['PMP-101'].value = 0;
```

### PLC scan cycle

A PLC doesn't run event-driven — it runs a fixed **scan cycle**:
1. **Input scan** — read all field inputs into process image
2. **Program execution** — run all ladder/FB rungs
3. **Output scan** — write process image outputs to field

Typical scan time: 10–50 ms. Safety PLCs (SIL-rated): 5–20 ms with redundancy checks.

### The OT Network architecture

```
                    [Corporate IT Network]
                            │
                    [DMZ / Firewall]  ← Critical security boundary
                            │
                    [SCADA Server / Historian]
                            │
                    [Control Network (Layer 2)]
                     ┌──────┴──────┐
                  [HMI 1]       [HMI 2]
                     └──────┬──────┘
              ┌─────────────┼─────────────┐
           [PLC-1]       [PLC-2]       [PLC-3]
           Intake      Treatment     Distribution
              │
          [Field devices: sensors, actuators, drives]
```

---

## 12. SCADA Software Vendors

### Supervisory / HMI platforms

| Product | Vendor | Strong in |
|---|---|---|
| **Ignition** | Inductive Automation | Web-based, unlimited clients, great for new projects |
| **Wonderware (AVEVA) InTouch** | AVEVA | Oil & gas, large plants; legacy installations |
| **FactoryTalk View** | Rockwell Automation | Allen-Bradley PLC ecosystems |
| **Citect SCADA** | AVEVA | Mining, utilities (Australia-born) |
| **iFIX** | GE Vernova | Power, pharma |
| **WinCC** | Siemens | Siemens PLC ecosystems |
| **ICONICS GENESIS64** | ICONICS (Mitsubishi) | Analytics-heavy, good web integration |

### Historians

| Product | Notes |
|---|---|
| **OSIsoft PI Server** (now AVEVA PI) | Industry standard for large plants; excellent compression |
| **Ignition Tag Historian** | Bundled with Ignition; any SQL database backend |
| **AVEVA Historian** | Integrates tightly with Wonderware |
| **InfluxDB** | Open-source; strong in IIoT / cloud deployments |
| **TimescaleDB** | Postgres extension; SQL-familiar teams |

### Open-source SCADA

| Project | Notes |
|---|---|
| **OpenSCADA** | Full SCADA suite, C++ |
| **IndigoSCADA** | C++, IEC-104, Modbus |
| **ScadaBR** | Java-based, Brazilian project |
| **mango-M2M** | Java; strong in energy metering |
| **Node-RED** | Node.js flow editor; popular for IIoT edge |

**This project is architecturally similar to a lightweight Node-RED + custom React frontend stack** — a pattern increasingly used for modern IIoT dashboards.

---

## 13. Going from This Project to a Real Plant

### Step 1: Replace the simulator with a real protocol driver

The `simulator.js` file is the only thing that needs replacing. Everything above it (alarm engine, historian, HMI) stays the same.

Add a Modbus TCP driver using the `modbus-serial` npm package:

```javascript
// Replace simulator.js with this for a real Modbus PLC:
const ModbusRTU = require('modbus-serial');
const client = new ModbusRTU();
await client.connectTCP('192.168.1.10', { port: 502 });

setInterval(async () => {
  // Read holding registers 30001–30020
  const data = await client.readInputRegisters(0, 20);
  liveTags['FIT-101'].value = data.data[0] / 65535 * 1500; // scale to EU
  liveTags['LIT-101'].value = data.data[1] / 65535 * 100;
  // ... etc
}, 1000);
```

For OPC-UA (modern PLCs) use the `node-opcua` package:

```javascript
const { OPCUAClient, AttributeIds } = require('node-opcua');
const client = OPCUAClient.create({ endpointMustExist: false });
await client.connect('opc.tcp://plc-ip:4840');
const session = await client.createSession();
// Subscribe to data changes
const subscription = await session.createSubscription2({ ... });
// The subscription callback updates liveTags exactly like simulator.js
```

### Step 2: Add authentication

Real SCADA systems have role-based access control. Add to the server:

```javascript
// 1. Add JWT middleware to Express
// 2. Roles: OPERATOR (can ACK alarms, start/stop pumps)
//           ENGINEER (can change setpoints)
//           VIEWER (read-only)
// 3. WebSocket: validate JWT on upgrade
// 4. Control commands: check role before applying
```

### Step 3: Redundancy

Real SCADA servers run in active/standby pairs. The simplest approach:
- Two identical backend servers
- A load balancer / HAProxy in front
- Shared historian database (or replication)
- Both connected to the same PLCs (PLCs handle two simultaneous comms connections)

### Step 4: Network segregation

- Put the SCADA server on an **OT network** (separate VLAN)
- The frontend HMI connects to the SCADA server over the OT network
- No direct connection from HMI to the internet
- Use a **data diode** or **unidirectional gateway** for historian data going to IT/cloud

### Step 5: Physical hardening

- SCADA servers: Windows Server in a hardened configuration (CIS Benchmark)
- No USB ports enabled
- Patching via a change management process (not automatic Windows Update — a patch can break a PLC driver)
- Antivirus with process-industry exception lists (Claroty, Dragos endpoint)
- Time synchronisation: GPS or NTP to a local stratum-1 server (timestamp accuracy is critical in incident analysis)

---

## 14. Cybersecurity in SCADA (OT Security)

### Why OT security is different from IT security

In IT: availability < confidentiality. You can patch a web server during a maintenance window.  
In OT: **availability is paramount**. A water treatment plant cannot stop. A patch that causes a 30-second PLC restart can cause a process upset.

### Key threats

| Threat | Real incident | Protection |
|---|---|---|
| Ransomware in control network | Oldsmar water plant (2021) | Network segmentation, no direct internet access |
| Spear-phishing → SCADA access | Ukraine power grid (2015) | MFA, email filtering, security awareness |
| Insider threat | Multiple | Role-based access, audit logging |
| Vulnerable OT protocols | Triton malware (2017) | Protocol-aware firewalls (Claroty, Nozomi) |
| Default credentials | Many | Change all default passwords on commissioning |

### Purdue Model (ICS Reference Architecture)

The network architecture in Section 11 follows the Purdue Model — the standard for separating OT and IT networks. Key rule: **traffic should only flow upward** (field → control → SCADA → enterprise). Direct connections from enterprise to field devices are a major red flag.

### NIST SP 800-82

The US NIST Guide for ICS Security describes controls specifically for SCADA environments. Its key additions over standard 800-53:

- Patch management must account for operational constraints
- Physical security of control panels and communication infrastructure
- Emergency (degraded) operating procedures when SCADA is unavailable
- Unidirectional gateways for historian data replication to IT

### In this project

The WebSocket server has **no authentication** — intentional for a learning tool but absolutely not production-ready. Before deploying:

1. Add TLS (`wss://`) — use a real certificate, not self-signed
2. Add JWT authentication on both REST and WebSocket upgrade
3. Implement rate limiting on control commands
4. Log every control action with operator identity and timestamp
5. Move to a dedicated OT VLAN

---

## 15. Extending This Project

Here are concrete next steps in order of value for learning:

### Beginner extensions

1. **Add a temperature tag (TIT-101)** — add to `tagDatabase.js`, simulate in `simulator.js`, show on P&ID
2. **Add a second plant area** — e.g. a chemical storage tank. Copy the pattern of an existing area.
3. **Add a pump runtime counter** — cumulative run-hours tag, useful for maintenance scheduling
4. **Change alarm setpoints via the UI** — make `hihi`/`hi` etc. writable from the Tag Browser

### Intermediate extensions

5. **OPC-UA client** — replace `simulator.js` with `node-opcua` connecting to a soft-PLC (like Codesys or OpenPLC running locally)
6. **PID controller** — implement a proper PID loop for chlorine residual control (DOS-202 output, AIT-401 feedback)
7. **Shift report** — add a daily PDF report showing min/max/avg for key tags and a count of alarm events
8. **MQTT bridge** — publish tag values to an MQTT broker; subscribe from a second dashboard (simulates a remote monitoring station)
9. **Authentication** — add JWT login, roles (Operator / Engineer / Admin), audit log

### Advanced extensions

10. **Real protocol driver** — connect to a free PLC simulator: Factory I/O, Codesys soft-PLC, or OpenPLC via Modbus TCP
11. **Redundant server** — run two backend instances, implement active/standby failover
12. **Mobile HMI** — build a React Native version of the dashboard for tablet-based field rounds
13. **Predictive maintenance** — use the historian data to train a simple anomaly detection model on filter DP trends

---

## 16. Glossary

| Term | Definition |
|---|---|
| **AI / AO** | Analogue Input / Output (4–20 mA signal) |
| **DCS** | Distributed Control System — similar to SCADA but process-focused (refineries, power plants); the control logic runs in the DCS controller, not in separate PLCs |
| **DI / DO** | Discrete (Digital) Input / Output (on/off signal) |
| **DNP3** | Distributed Network Protocol — widely used in water and power utilities |
| **EU / EGU** | Engineering Units / Engineering Unit Value — the scaled, meaningful value (e.g. 623 L/min vs. raw 3,245 ADC counts) |
| **Faceplate** | Standard popup dialog for interacting with a single piece of equipment |
| **HART** | Highway Addressable Remote Transducer — digital communication layered on 4–20 mA; allows device configuration and diagnostics over the same two wires |
| **HMI** | Human-Machine Interface — the operator display |
| **Historian** | Time-series database that records all process values |
| **Ladder Logic** | The most common PLC programming language, visually resembling relay logic diagrams |
| **MCC** | Motor Control Centre — electrical panel housing motor starters and VFDs |
| **Modbus** | Simple, 1979 serial protocol; still the most widely deployed industrial protocol |
| **OPC-UA** | OPC Unified Architecture — modern, secure, platform-agnostic industrial communication standard |
| **OT** | Operational Technology — hardware and software that controls physical processes (vs. IT which manages information) |
| **P&ID** | Piping and Instrumentation Diagram — the engineering drawing showing all instruments and control loops |
| **PLC** | Programmable Logic Controller — the industrial computer that runs control logic and interfaces with field devices |
| **RTU** | Remote Terminal Unit — like a PLC but designed for remote monitoring over slow/unreliable links |
| **SCADA** | Supervisory Control and Data Acquisition |
| **SIL** | Safety Integrity Level (IEC 61511) — rating for safety instrumented systems (SIL 1–4) |
| **Tag** | The fundamental data object in SCADA — a named variable with a value, quality, and timestamp |
| **VFD** | Variable Frequency Drive — controls pump motor speed; allows flow control without a modulating valve |
