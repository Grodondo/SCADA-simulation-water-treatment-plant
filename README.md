# Water Treatment Plant — Production SCADA System

> A fully functional, production-grade **SCADA** (Supervisory Control and Data Acquisition) system simulating a municipal water treatment plant.  Built for learning and demonstrating every major SCADA concept in a real, running environment.

---
<img width="1907" height="900" alt="Captura de pantalla 2026-05-20 091246" src="https://github.com/user-attachments/assets/7a8aa5a2-9376-4a65-aff4-509063a46523" />
---

## Table of Contents

1. [What is SCADA?](#what-is-scada)
2. [Plant Overview](#plant-overview)
3. [Architecture](#architecture)
4. [Features](#features)
5. [Quick Start](#quick-start)
6. [SCADA Concepts Covered](#scada-concepts-covered)
7. [Project Structure](#project-structure)
8. [API Reference](#api-reference)
9. [Tag Naming Convention](#tag-naming-convention)

---

## What is SCADA?

**SCADA** stands for *Supervisory Control and Data Acquisition*.  It is a class of industrial control system used across:

- Water treatment & distribution
- Power generation & transmission
- Oil & gas pipelines
- Manufacturing & process control
- Building automation

A SCADA system consists of:

| Component | This Project |
|-----------|-------------|
| **Field Devices** (PLCs, RTUs) | `ProcessSimulator` — mimics real PLC I/O |
| **Communications** | WebSocket (real SCADA uses Modbus, DNP3, OPC-UA) |
| **Data Server** | Express + Historian (SQLite) |
| **HMI** | React dashboard with P&ID, trends, alarms |
| **Historian** | SQLite time-series DB (industrial: OSIsoft PI, InfluxDB) |
| **Alarm Management** | ISA-18.2 compliant alarm engine |

---

## Plant Overview

This system simulates a complete **Municipal Water Treatment Plant** (WTP-01):

```
[River Source]
      │  FIT-101 (Flow)
      ▼  VLV-101 (Intake Valve)
[Intake Wet Well]  ← LIT-101 (Level)
      │
      ▼  PMP-101 / PMP-102 (Raw Water Pumps — duty/standby)
      │
      ▼  DOS-201 (Coagulant / Alum dosing)
         AIT-201 (pH)  AIT-202 (Turbidity)
      │
      ▼  DOS-202 (Chlorine dosing)
      │
[Sedimentation Tank]  ← LIT-301 (Level)
      │  FIT-301 (Filter Inlet Flow)
      ▼
[Rapid Sand Filter]  ← PDT-301 (Differential Pressure)
      │  VLV-301 (Backwash Valve — auto-triggered at DP Hi-Hi)
      ▼  AIT-301 (Settled Turbidity)
[Clear Well]  ← LIT-401 (Level)
      │  AIT-401 (Residual Chlorine)
      ▼  PMP-401 / PMP-402 (Distribution Pumps — duty/standby)
         VLV-401 (Distribution Control Valve)
      │  FIT-401 (Distribution Flow)
         PIT-401 (Distribution Pressure)
      ▼
[Distribution Network]
```

---

## Architecture

```
┌─────────────────────────────────────────────────────────┐
│                     SCADA BACKEND                        │
│                    (Node.js / Express)                   │
│                                                          │
│  ┌──────────────┐   ┌────────────┐   ┌───────────────┐  │
│  │  Simulator   │──▶│  Alarm     │──▶│  Historian    │  │
│  │  (Physics)   │   │  Engine    │   │  (SQLite)     │  │
│  └──────────────┘   └────────────┘   └───────────────┘  │
│          │                                               │
│  ┌───────▼────────────────────────────────────────────┐  │
│  │  WebSocket Server  +  REST API  (port 3001)        │  │
│  └───────────────────────────────┬────────────────────┘  │
└──────────────────────────────────│────────────────────────┘
                                   │ ws:// + HTTP
┌──────────────────────────────────▼────────────────────────┐
│                    SCADA FRONTEND (HMI)                    │
│                   (React + TypeScript + Vite)              │
│                                                            │
│  ┌─────────┐  ┌──────────┐  ┌──────────┐  ┌───────────┐  │
│  │Dashboard│  │ Process  │  │  Trend   │  │  Alarms   │  │
│  │  KPIs   │  │  View    │  │  Charts  │  │  Manager  │  │
│  │         │  │ (P&ID    │  │(Recharts)│  │(ISA-18.2) │  │
│  │         │  │  SVG)    │  │          │  │           │  │
│  └─────────┘  └──────────┘  └──────────┘  └───────────┘  │
│                                                            │
│  ┌──────────────────────────────────────────────────────┐  │
│  │  Zustand Store — live tag values, alarms, WS state   │  │
│  └──────────────────────────────────────────────────────┘  │
└────────────────────────────────────────────────────────────┘
```

### Data Flow

1. **Simulator** executes a 1 Hz physics tick (process model)
2. Tag values written to the **Live Tag Map** (in-memory)
3. **Alarm Engine** evaluates limits on every tick
4. **Historian** logs every 5 ticks to SQLite
5. **WebSocket** broadcasts the full snapshot to all clients each second
6. **Zustand store** merges incoming data; React components re-render

---

## Features

### Process Simulation
- Physics-based 1 Hz simulation (tank levels, pump flows, chemistry)
- Realistic pump ramp-up/down (flow doesn't jump instantly)
- Diurnal (time-of-day) demand variation for intake flow
- Filter fouling model with automated backwash cycle
- pH, turbidity, and chlorine residual calculations
- Auto control loops: duty/standby pump logic based on tank levels

### HMI Screens
- **Dashboard** — KPI cards, level bars, equipment status, mini alarm panel
- **Process View** — Full interactive SVG P&ID with live data overlay
- **Trends** — Multi-tag historian chart (15 min to 24 hours), auto-refresh
- **Alarms** — ISA-18.2 compliant active alarm table + history log
- **Tag Browser** — Searchable table of all 24 I/O tags

### Alarm Management (ISA-18.2)
- HIHI / HI / LO / LOLO limit types per analog tag
- Priority: HIGH (red/flashing) / MEDIUM (amber)
- States: ACTIVE_UNACKED → ACTIVE_ACKED → RETURNED_UNACKED → NORMAL
- Per-alarm acknowledge + "Acknowledge All"
- Alarm dead-band (hysteresis) to prevent chattering
- Alarm history ring buffer (last 500 events)
- Auto-backwash triggered from filter PDT HIHI alarm

### Data Historian
- SQLite time-series database (`backend/data/historian.db`)
- Logs every 5 seconds; 24-hour rolling retention
- Bucket-average downsampling for trend queries
- REST query API with time range and tag selection

### Equipment Control
- Click any pump, valve, or dosing pump on the P&ID
- Start / Stop / Reset for discrete equipment
- Slider + numeric setpoint for analog outputs
- Two-step confirmation for analog setpoint changes
- Commands broadcast via WebSocket to the simulator

---

## Quick Start

### Prerequisites

- Node.js 18+ (https://nodejs.org)
- npm 9+

### 1. Install dependencies

```bash
# Backend
cd backend
npm install

# Frontend
cd ../frontend
npm install
```

### 2. Start the backend

```bash
cd backend
npm start
# Server listening on http://localhost:3001
# WebSocket on ws://localhost:3001
```

### 3. Start the frontend (new terminal)

```bash
cd frontend
npm run dev
# HMI available at http://localhost:5173
```

### 4. Open the HMI

Navigate to **http://localhost:5173** — the dashboard will connect automatically.

> **Tip:** Open the browser DevTools → Console to see WebSocket messages in real-time.

---

## SCADA Concepts Covered

| Concept | Where to Find It |
|---------|-----------------|
| **Tag Database** | `backend/src/tagDatabase.js` — ISA-5.1 tag naming |
| **Process Simulation** | `backend/src/simulator.js` — physics model |
| **Real-time Communication** | WebSocket in `server.js` (real: Modbus TCP, OPC-UA) |
| **HMI / P&ID** | `WaterTreatmentPID.tsx` — interactive SVG diagram |
| **Alarm Management** | `backend/src/alarmEngine.js` + `AlarmsPage.tsx` |
| **SCADA Historian** | `backend/src/historian.js` + `TrendsPage.tsx` |
| **Equipment Control** | `ControlDialog.tsx` + `server.js` control route |
| **Auto Control Loops** | `simulator.js` — pump duty/standby, backwash trigger |
| **Data Quality** | `quality` field on every tag (GOOD/BAD/UNCERTAIN) |
| **Redundancy Concept** | Dual pumps (duty + standby) per pump station |

---

## Project Structure

```
p1/
├── backend/                      # SCADA data server
│   ├── server.js                 # Express + WebSocket main entry point
│   ├── package.json
│   ├── data/
│   │   └── historian.db          # SQLite historian (auto-created)
│   └── src/
│       ├── tagDatabase.js        # Tag catalog (ISA-5.1 naming)
│       ├── simulator.js          # Physics-based process simulator
│       ├── alarmEngine.js        # ISA-18.2 alarm management engine
│       └── historian.js          # Time-series data logger
│
├── frontend/                     # SCADA HMI (React)
│   ├── index.html
│   ├── vite.config.ts
│   ├── tailwind.config.js
│   └── src/
│       ├── App.tsx               # Routing + WebSocket mount
│       ├── index.css             # Industrial dark theme
│       ├── types/scada.ts        # TypeScript type definitions
│       ├── store/scadaStore.ts   # Zustand global state
│       ├── hooks/useWebSocket.ts # WS connection + auto-reconnect
│       └── components/
│           ├── Layout/           # Sidebar + Header + Layout wrapper
│           ├── Dashboard/        # KPI cards + overview panels
│           ├── ProcessView/      # P&ID SVG + ControlDialog
│           ├── Trends/           # Recharts historian viewer
│           ├── Alarms/           # ISA-18.2 alarm management UI
│           └── TagBrowser/       # Tag catalog table
│
└── README.md
```

---

## API Reference

### REST Endpoints

| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/tags` | All tags with current live values |
| GET | `/api/tags/:id` | Single tag details |
| GET | `/api/history?tags=FIT-101,LIT-401&duration=3600` | Historian query |
| GET | `/api/alarms/active` | Current active alarms |
| GET | `/api/alarms/history` | Alarm event log |
| POST | `/api/alarms/:id/ack` | Acknowledge one alarm |
| POST | `/api/alarms/ack-all` | Acknowledge all alarms |
| POST | `/api/control` | `{ tagId, value }` — set tag value |

### WebSocket Protocol

**Server → Client (every 1 second):**
```json
{
  "type": "update",
  "ts": 1716000000000,
  "tags": {
    "FIT-101": { "value": 823.4, "quality": "GOOD" }
  },
  "alarms": {
    "active": [...],
    "unackedCount": 2
  }
}
```

**Client → Server:**
```json
// Control command
{ "type": "control",   "tagId": "PMP-101", "value": 1 }
// Acknowledge alarm
{ "type": "ackAlarm",  "alarmId": "uuid-here" }
// Request history
{ "type": "getHistory", "tags": ["FIT-101"], "startTs": 1716000000000, "endTs": 1716003600000 }
```

---

## Tag Naming Convention (ISA-5.1)

Tags follow ISA/ANSI 5.1 instrument identification standard:

```
<Measured Variable><Modifier><Function>-<Loop Number>

Examples:
  FIT-101  →  Flow (F) + Indicating (I) + Transmitter (T) — Loop 101
  LIT-301  →  Level (L) + Indicating (I) + Transmitter (T) — Loop 301
  AIT-201  →  Analyser (A) + Indicating (I) + Transmitter (T) — Loop 201
  PDT-301  →  Pressure Differential (PD) + Transmitter (T) — Loop 301
  PMP-101  →  Pump — 101
  VLV-101  →  Valve — 101
  DOS-201  →  Dosing pump — 201
```

Area numbering:
- **100-series** → Intake
- **200-series** → Chemical Treatment
- **300-series** → Sedimentation & Filtration
- **400-series** → Clear Well & Distribution
