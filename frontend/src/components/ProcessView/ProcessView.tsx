import { useScadaStore } from '../../store/scadaStore';
import WaterTreatmentPID from './WaterTreatmentPID';

export default function ProcessView() {
  const sendCommand = useScadaStore(s => s.sendCommand);

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-lg font-semibold text-white">Process View — P&amp;ID</h2>
        <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
          ISA-5.1 Piping &amp; Instrumentation Diagram — click equipment to issue commands
        </p>
      </div>
      <WaterTreatmentPID onSendCommand={sendCommand} />
    </div>
  );
}
