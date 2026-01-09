import { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import '../index.css';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { SquaresFour, CloudArrowUp, CheckCircle, Warning, CircleNotch, CloudSlash } from '@phosphor-icons/react';
import { Card, CardContent } from '@/components/ui/card';

const API_Base = 'http://127.0.0.1:3456/api';

const Popup = () => {
  const [apiKey, setApiKey] = useState('');
  const [projects, setProjects] = useState<Array<{ id: string; name: string }>>([]);
  const [selectedProject, setSelectedProject] = useState('');
  const [status, setStatus] = useState('');
  const [statusType, setStatusType] = useState<'info' | 'success' | 'error'>('info');
  const [loading, setLoading] = useState(false);
  const [maxReviews, setMaxReviews] = useState(100);
  const [isOffline, setIsOffline] = useState(false);

  useEffect(() => {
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
        setIsOffline(false);
        setStatus('');
      } else {
        setStatus('Failed to connect to Desktop App. Is it running?');
        setStatusType('error');
        setIsOffline(true);
      }
    } catch (e) {
      setStatus('Desktop App offline');
      setStatusType('error');
      setIsOffline(true);
    }
  };

  const handleSaveKey = () => {
    chrome.storage.local.set({ apiKey });
    fetchProjects(apiKey);
    setStatus('API Key saved!');
    setStatusType('success');
  };

  const handleCollect = async () => {
    if (isOffline) return;

    if (!selectedProject || !apiKey) {
      setStatus('Please select a project and set API Key');
      setStatusType('error');
      return;
    }

    setLoading(true);
    setStatus('Scanning...');
    setStatusType('info');

    chrome.storage.local.set({ lastProject: selectedProject });

    console.log('[Popup] handleCollect triggered');
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    
    console.log('[Popup] Active tab:', tab);

    if (!tab.id) {
       console.error('[Popup] No active tab ID found');
       setStatus('No active tab');
       setStatusType('error');
       setLoading(false);
       return;
    }

    console.log(`[Popup] Sending message to tab ${tab.id} (${tab.url})`);

    chrome.tabs.sendMessage(tab.id, {
      action: 'COLLECT_DATA',
      data: {
        projectId: selectedProject,
        maxReviews: maxReviews
      }
    }, (response) => {
      console.log('[Popup] Response received:', response);
      console.log('[Popup] LastError:', chrome.runtime.lastError);

      setLoading(false);
      if (chrome.runtime.lastError) {
        console.error('[Popup] Runtime Error:', chrome.runtime.lastError.message);
        setStatus(`Error: ${chrome.runtime.lastError.message}`);
        setStatusType('error');
      } else if (response && response.success) {
        setStatus(`Success! Collected ${response.count} product(s)`);
        setStatusType('success');
      } else {
        setStatus(`Failed: ${response?.error || 'Unknown error'}`);
        setStatusType('error');
      }
    });
  };

  return (
    <div className="w-[350px] p-4 bg-background text-foreground min-h-[450px] flex flex-col font-sans">
      <div className="flex items-center gap-3 mb-6">
         <div className="w-8 h-8 rounded-lg bg-gradient-to-tr from-blue-600 to-indigo-600 flex items-center justify-center shadow-lg shadow-blue-900/20">
            <SquaresFour weight="fill" className="text-white w-5 h-5" />
         </div>
         <div>
            <h1 className="font-heading font-bold text-lg tracking-tight leading-tight">CompetInsight</h1>
            <p className="text-xs text-muted-foreground">Extension Helper</p>
         </div>
      </div>

      <div className="space-y-4 flex-1">
        <div className="space-y-2">
          <Label className="text-xs font-semibold uppercase text-muted-foreground tracking-wider">Configuration</Label>
          <div className="flex gap-2">
            <Input 
              type="password" 
              value={apiKey} 
              onChange={(e) => setApiKey(e.target.value)}
              placeholder="Paste API Key here..."
              className="flex-1 font-mono text-xs"
            />
            <Button onClick={handleSaveKey} size="sm" variant="outline">
              Save
            </Button>
          </div>
        </div>

        {/* Offline / Online Content */}
        {isOffline ? (
           <Card className="border-dashed border-2 border-destructive/20 bg-destructive/5">
              <CardContent className="flex flex-col items-center justify-center py-8 text-center">
                  <CloudSlash className="w-8 h-8 text-destructive mb-2" />
                  <h3 className="font-semibold text-destructive">Desktop App Offline</h3>
                  <p className="text-xs text-muted-foreground mt-1 max-w-[200px]">
                    Please ensure the CompetInsight Desktop App is running to collect data.
                  </p>
                  <Button 
                    variant="outline" 
                    size="sm" 
                    onClick={() => fetchProjects(apiKey)}
                    className="mt-4 gap-2"
                  >
                    <CircleNotch weight="bold" /> Retry Connection
                  </Button>
              </CardContent>
           </Card>
        ) : (
           <>
             <div className="space-y-2">
               <Label className="text-xs font-semibold uppercase text-muted-foreground tracking-wider">Target Project</Label>
                <Select value={selectedProject} onValueChange={setSelectedProject}>
                   <SelectTrigger>
                      <SelectValue placeholder="Select Project..." />
                   </SelectTrigger>
                   <SelectContent>
                      {projects.map(p => (
                        <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>
                      ))}
                   </SelectContent>
                </Select>
                {projects.length === 0 && apiKey && (
                  <p className="text-xs text-yellow-500 mt-1 flex items-center gap-1">
                    <Warning /> No projects found. Check Desktop App.
                  </p>
                )}
             </div>
             
             <div className="space-y-2">
               <Label className="text-xs font-semibold uppercase text-muted-foreground tracking-wider">Max Reviews</Label>
                <Input 
                   type="number" 
                   value={maxReviews} 
                   onChange={(e) => setMaxReviews(Number(e.target.value))}
                />
             </div>
           </>
        )}
      </div>

      <div className="mt-6 space-y-4">
        {status && !isOffline && (
          <div className={`p-3 rounded-md text-xs flex items-center gap-2 border ${
            statusType === 'error' ? 'bg-destructive/10 text-destructive border-destructive/20' : 
            statusType === 'success' ? 'bg-green-500/10 text-green-600 border-green-500/20 dark:text-green-400' : 
            'bg-muted text-muted-foreground border-border'
          }`}>
             {statusType === 'error' && <Warning className="w-4 h-4 shrink-0" />}
             {statusType === 'success' && <CheckCircle className="w-4 h-4 shrink-0" />}
             {statusType === 'info' && <CircleNotch className="w-4 h-4 shrink-0 animate-spin" />}
             {status}
          </div>
        )}

        <Button 
          onClick={handleCollect} 
          disabled={loading || isOffline}
          className="w-full gap-2"
          variant={isOffline ? "secondary" : "default"}
        >
          {loading ? (
             <>
               <CircleNotch className="w-4 h-4 animate-spin" /> Collecting...
             </>
          ) : (
             <>
               <CloudArrowUp className="w-4 h-4" /> {isOffline ? 'Desktop App Offline' : 'Collect Data'}
             </>
          )}
        </Button>
      </div>
    </div>
  );
};

const container = document.getElementById('root');
const root = createRoot(container!);
root.render(<Popup />);
