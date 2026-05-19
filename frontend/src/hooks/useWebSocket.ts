/**
 * useWebSocket.ts
 * Manages the WebSocket connection to the SCADA backend.
 * Auto-reconnects on disconnect with exponential back-off.
 */

import { useEffect, useRef, useCallback } from 'react';
import type { WsIncomingMessage } from '../types/scada';
import { useScadaStore } from '../store/scadaStore';

const WS_URL = `ws://${window.location.hostname}:3001`;
const RECONNECT_DELAYS = [1000, 2000, 4000, 8000, 15000]; // ms

export function useWebSocket() {
  const wsRef       = useRef<WebSocket | null>(null);
  const retryRef    = useRef(0);
  const retryTimer  = useRef<ReturnType<typeof setTimeout> | null>(null);
  const unmountedRef = useRef(false);

  const {
    setConnected, setConnecting,
    setTagCatalog, applyTagSnapshot, applyAlarmUpdate,
    registerWsActions,
  } = useScadaStore();

  const connect = useCallback(() => {
    if (unmountedRef.current) return;
    setConnecting(true);

    const ws = new WebSocket(WS_URL);
    wsRef.current = ws;

    ws.onopen = () => {
      console.log('[WS] Connected');
      retryRef.current = 0;
      setConnected(true);

      // Fetch tag catalog via REST (only needed once)
      fetch('/api/tags')
        .then(r => r.json())
        .then(catalog => useScadaStore.getState().setTagCatalog(catalog))
        .catch(err => console.error('[WS] Failed to load tag catalog:', err));
    };

    ws.onmessage = (event) => {
      let msg: WsIncomingMessage;
      try { msg = JSON.parse(event.data); } catch { return; }

      switch (msg.type) {
        case 'snapshot':
          applyTagSnapshot(msg.tags, msg.ts);
          applyAlarmUpdate(msg.alarms.active, msg.alarms.history, msg.alarms.unackedCount);
          break;

        case 'update':
          applyTagSnapshot(msg.tags, msg.ts);
          applyAlarmUpdate(msg.alarms.active, undefined, msg.alarms.unackedCount);
          break;

        case 'alarmUpdate':
          applyAlarmUpdate(msg.active, msg.history, msg.unackedCount);
          break;
      }
    };

    ws.onclose = () => {
      if (unmountedRef.current) return;
      console.log('[WS] Disconnected');
      setConnected(false);
      // Schedule reconnect
      const delay = RECONNECT_DELAYS[Math.min(retryRef.current, RECONNECT_DELAYS.length - 1)];
      retryRef.current++;
      console.log(`[WS] Reconnecting in ${delay}ms (attempt ${retryRef.current})`);
      retryTimer.current = setTimeout(connect, delay);
    };

    ws.onerror = (err) => {
      console.error('[WS] Error:', err);
      ws.close();
    };
  }, [setConnected, setConnecting, applyTagSnapshot, applyAlarmUpdate]);

  /** Send a control command to the backend */
  const sendCommand = useCallback((tagId: string, value: number) => {
    wsRef.current?.send(JSON.stringify({ type: 'control', tagId, value }));
  }, []);

  /** Acknowledge an alarm */
  const acknowledgeAlarm = useCallback((alarmId: string) => {
    wsRef.current?.send(JSON.stringify({ type: 'ackAlarm', alarmId }));
  }, []);

  /** Request historical trend data */
  const requestHistory = useCallback(
    (tags: string[], startTs: number, endTs: number) => {
      wsRef.current?.send(JSON.stringify({ type: 'getHistory', tags, startTs, endTs }));
    },
    []
  );

  useEffect(() => {
    unmountedRef.current = false;
    connect();
    // Register WS actions in the global store so any component can use them
    registerWsActions(sendCommand, acknowledgeAlarm, requestHistory);
    return () => {
      unmountedRef.current = true;
      if (retryTimer.current) clearTimeout(retryTimer.current);
      wsRef.current?.close();
    };
  }, [connect, registerWsActions, sendCommand, acknowledgeAlarm, requestHistory]);

  return { sendCommand, acknowledgeAlarm, requestHistory };
}
