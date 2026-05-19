import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { useWebSocket } from './hooks/useWebSocket';
import Layout from './components/Layout/Layout';
import Dashboard from './components/Dashboard/Dashboard';
import ProcessView from './components/ProcessView/ProcessView';
import TrendsPage from './components/Trends/TrendsPage';
import AlarmsPage from './components/Alarms/AlarmsPage';
import TagBrowser from './components/TagBrowser/TagBrowser';

function App() {
  // Mount WebSocket connection at the top level so it persists across routes
  useWebSocket();

  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Layout />}>
          <Route index element={<Navigate to="/dashboard" replace />} />
          <Route path="dashboard"    element={<Dashboard />} />
          <Route path="process-view" element={<ProcessView />} />
          <Route path="trends"       element={<TrendsPage />} />
          <Route path="alarms"       element={<AlarmsPage />} />
          <Route path="tags"         element={<TagBrowser />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}

export default App;
