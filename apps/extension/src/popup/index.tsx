import { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import '../index.css';

const API_Base = 'http://127.0.0.1:3456/api';

const Popup = () => {
  const [apiKey, setApiKey] = useState('');
  const [projects, setProjects] = useState<Array<{ id: string; name: string }>>([]);
  const [selectedProject, setSelectedProject] = useState('');
  const [status, setStatus] = useState('');
  const [loading, setLoading] = useState(false);
  const [maxReviews, setMaxReviews] = useState(100);

  useEffect(() => {
    // Load API Key
    chrome.storage.local.get(['apiKey', 'lastProject'], (result) => {
      if (result.apiKey) {
        setApiKey(result.apiKey);
        fetchProjects(result.apiKey);
      }
      if (result.lastProject) setSelectedProject(result.lastProject);
    });
  }, []);

  const fetchProjects = async (key: string) => {
    try {
      const res = await fetch(`${API_Base}/projects`, {
        headers: { Authorization: `Bearer ${key}` }
      });
      if (res.ok) {
        const data = await res.json();
        setProjects(data.projects);
      } else {
        setStatus('Failed to connect to Desktop App. Is it running?');
      }
    } catch (e) {
      setStatus('Desktop App offline');
    }
  };

  const handleSaveKey = () => {
    chrome.storage.local.set({ apiKey });
    fetchProjects(apiKey);
    setStatus('API Key saved!');
  };

  const handleCollect = async () => {
    if (!selectedProject || !apiKey) {
      setStatus('Please select a project and set API Key');
      return;
    }

    setLoading(true);
    setStatus('Scanning...');

    // Save project selection
    chrome.storage.local.set({ lastProject: selectedProject });

    // Send message to Content Script
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    
    if (!tab.id) {
       setStatus('No active tab');
       setLoading(false);
       return;
    }

    chrome.tabs.sendMessage(tab.id, {
      action: 'COLLECT_DATA',
      data: {
        projectId: selectedProject,
        maxReviews: maxReviews
      }
    }, (response) => {
      setLoading(false);
      if (chrome.runtime.lastError) {
        setStatus('Error: Refresh page or check permissions');
      } else if (response && response.success) {
        setStatus(`Success! Collected ${response.count} product(s)`);
      } else {
        setStatus(`Failed: ${response?.error || 'Unknown error'}`);
      }
    });
  };

  return (
    <div className="w-80 p-4 bg-slate-900 text-white min-h-[400px]">
      <h1 className="text-xl font-bold mb-4 text-blue-400">CompetInsight</h1>
      
      <div className="mb-4">
        <label className="block text-sm mb-1 text-slate-400">API Key</label>
        <div className="flex gap-2">
          <input 
            type="password" 
            value={apiKey} 
            onChange={(e) => setApiKey(e.target.value)}
            className="flex-1 bg-slate-800 border border-slate-700 rounded px-2 py-1 text-sm"
          />
          <button onClick={handleSaveKey} className="bg-blue-600 hover:bg-blue-500 px-3 py-1 rounded text-xs">
            Save
          </button>
        </div>
      </div>

      <div className="mb-4">
        <label className="block text-sm mb-1 text-slate-400">Target Project</label>
        <select 
          value={selectedProject} 
          onChange={(e) => setSelectedProject(e.target.value)}
          className="w-full bg-slate-800 border border-slate-700 rounded px-2 py-1 text-sm"
        >
          <option value="">Select Project...</option>
          {projects.map(p => (
            <option key={p.id} value={p.id}>{p.name}</option>
          ))}
        </select>
        {projects.length === 0 && apiKey && (
          <p className="text-xs text-yellow-500 mt-1">No projects found. Create one in Desktop App.</p>
        )}
      </div>
      
      <div className="mb-6">
        <label className="block text-sm mb-1 text-slate-400">Max Reviews</label>
         <input 
            type="number" 
            value={maxReviews} 
            onChange={(e) => setMaxReviews(Number(e.target.value))}
            className="w-full bg-slate-800 border border-slate-700 rounded px-2 py-1 text-sm"
          />
      </div>

      <button 
        onClick={handleCollect} 
        disabled={loading}
        className={`w-full py-2 rounded font-semibold ${loading ? 'bg-slate-600' : 'bg-green-600 hover:bg-green-500'}`}
      >
        {loading ? 'Collecting...' : 'Collect Data'}
      </button>

      {status && (
        <div className="mt-4 p-2 bg-slate-800 rounded text-xs text-center border border-slate-700">
          {status}
        </div>
      )}
    </div>
  );
};

const container = document.getElementById('root');
const root = createRoot(container!);
root.render(<Popup />);
