import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Loader2, Plus, Trash2, Save, Copy, RefreshCw } from 'lucide-react';

import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { PreprocessingPipeline } from '@/components/ReviewAnalysis/PreprocessingPipeline';

const SettingsPage = () => {
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  
  const [apiKey, setApiKey] = useState('');
  const [regenerating, setRegenerating] = useState(false);

  const [stopwords, setStopwords] = useState('');
  const [slangInput, setSlangInput] = useState<{key: string, value: string}[]>([]);
  const [newSlangKey, setNewSlangKey] = useState('');
  const [newSlangValue, setNewSlangValue] = useState('');
  
  const [projects, setProjects] = useState<any[]>([]);

  // Preprocessing State
  const [preprocessingSteps, setPreprocessingSteps] = useState([
    { id: 'cleaning', label: 'Cleaning', enabled: true },
    { id: 'case_folding', label: 'Case Folding', enabled: true },
    { id: 'tokenization', label: 'Tokenization', enabled: true },
    { id: 'stopword_removal', label: 'Stopword Removal', enabled: true },
    { id: 'stemming', label: 'Stemming', enabled: true }
  ]);

  const handleToggleStep = (id: string, enabled: boolean) => {
    setPreprocessingSteps(steps => 
      steps.map(step => step.id === id ? { ...step, enabled } : step)
    );
  };

  useEffect(() => {
    loadConfig();
  }, []);

  const loadConfig = async () => {
    setLoading(true);
    try {
      const config = await window.electronAPI.invoke('config:getSentiment');
      setStopwords(config.stopwords.join(', '));
      
      const slangList = Object.entries(config.slang).map(([key, value]) => ({ 
        key, value: String(value) 
      }));
      setSlangInput(slangList);

      // Load API Key
      const key = await window.electronAPI.getApiKey();
      setApiKey(key);
      
      // Load Projects for Maintenance
      const proj = await window.electronAPI.listProjects();
      setProjects(proj);

      if (config.preprocessing) {
         setPreprocessingSteps(prev => prev.map(step => ({
            ...step,
            enabled: config.preprocessing[step.id] ?? step.enabled
         })));
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const stopwordList = stopwords.split(',').map(s => s.trim()).filter(Boolean);
      const slangMap = slangInput.reduce((acc, curr) => ({ ...acc, [curr.key]: curr.value }), {});
      
      const preprocessingMap = preprocessingSteps.reduce((acc, step) => ({ ...acc, [step.id]: step.enabled }), {});

      await window.electronAPI.invoke('config:saveSentiment', {
         stopwords: stopwordList,
         slang: slangMap,
         preprocessing: preprocessingMap
      });
      alert('Settings saved!');
    } catch (e) {
      alert('Failed to save settings');
    } finally {
      setSaving(false);
    }
  };

  const addSlang = () => {
    if (newSlangKey && newSlangValue) {
       setSlangInput([...slangInput, { key: newSlangKey, value: newSlangValue }]);
       setNewSlangKey('');
       setNewSlangValue('');
    }
  };

  const removeSlang = (index: number) => {
     setSlangInput(slangInput.filter((_, i) => i !== index));
  };

  const handleRegenerateKey = async () => {
    if (!confirm('Are you sure? This will invalidate the old key.')) return;
    setRegenerating(true);
    try {
      const newKey = await window.electronAPI.regenerateApiKey();
      setApiKey(newKey);
    } finally {
      setRegenerating(false);
    }
  };

  const copyKey = () => {
    navigator.clipboard.writeText(apiKey);
    alert('API Key copied!');
  };

  return (
    <div className="p-8 max-w-4xl mx-auto space-y-8 animate-in fade-in duration-500">
      <div>
        <h1 className="text-3xl font-heading font-bold tracking-tight text-foreground">Settings</h1>
        <p className="text-muted-foreground mt-1">Configure global application settings.</p>
      </div>

      <div className="space-y-6">
         {/* API Key Configuration */}
         <Card>
            <CardHeader>
              <CardTitle>API Configuration</CardTitle>
              <CardDescription>Manage your access key for external integrations.</CardDescription>
            </CardHeader>
            <CardContent>
               <div className="flex gap-4 items-center">
                  <div className="flex-1 bg-muted p-3 rounded font-mono text-sm break-all border border-input">
                     {apiKey || "Loading..."}
                  </div>
                  <Button variant="outline" size="icon" onClick={copyKey} title="Copy Key">
                     <Copy className="w-4 h-4" />
                  </Button>
                  <Button variant="destructive" size="icon" onClick={handleRegenerateKey} disabled={regenerating} title="Regenerate Key">
                     {regenerating ? <Loader2 className="animate-spin w-4 h-4" /> : <RefreshCw className="w-4 h-4" />}
                  </Button>
               </div>
            </CardContent>
         </Card>

         {/* Sentiment Configuration */}
         <Card>
           <CardHeader>
             <CardTitle>Sentiment Configuration</CardTitle>
             <CardDescription>Customize text processing for better analysis results.</CardDescription>
           </CardHeader>
           <CardContent className="space-y-6">
             
             {/* Custom Stopwords */}
             <div className="space-y-2">
                <label className="text-sm font-medium">Custom Stopwords</label>
                <p className="text-xs text-muted-foreground">Comma separated words to ignore (e.g. "yg, dgn, dll")</p>
                <Textarea 
                   value={stopwords} 
                   onChange={e => setStopwords(e.target.value)}
                   placeholder="Enter words..."
                   className="min-h-[100px]"
                />
             </div>

             {/* Slang Dictionary */}
             <div className="space-y-4">
                <div className="flex justify-between items-center">
                   <div>
                     <label className="text-sm font-medium">Slang Dictionary</label>
                     <p className="text-xs text-muted-foreground">Map informal words to formal Indonesian.</p>
                   </div>
                </div>
                
                <div className="flex gap-2 items-end">
                   <div className="space-y-1 flex-1">
                      <label className="text-xs">Slang / Abbr</label>
                      <Input value={newSlangKey} onChange={e => setNewSlangKey(e.target.value)} placeholder="e.g. yg" />
                   </div>
                   <div className="space-y-1 flex-1">
                      <label className="text-xs">Formal Word</label>
                      <Input value={newSlangValue} onChange={e => setNewSlangValue(e.target.value)} placeholder="e.g. yang" />
                   </div>
                   <Button onClick={addSlang} size="icon" variant="secondary">
                      <Plus className="w-4 h-4" />
                   </Button>
                </div>

                <div className="border rounded-md divide-y max-h-[200px] overflow-auto">
                   {slangInput.map((item, i) => (
                      <div key={i} className="flex justify-between items-center p-2 text-sm">
                         <div className="flex gap-4">
                            <span className="font-mono bg-muted px-1 rounded">{item.key}</span>
                            <span>→</span>
                            <span className="font-medium text-green-600 dark:text-green-400">{item.value}</span>
                         </div>
                         <Button onClick={() => removeSlang(i)} size="icon" variant="ghost" className="h-6 w-6 text-destructive">
                            <Trash2 className="w-3 h-3" />
                         </Button>
                      </div>
                   ))}
                   {slangInput.length === 0 && <div className="p-4 text-center text-muted-foreground text-xs">No slang words defined.</div>}
                </div>
             </div>

             <div className="flex justify-end pt-4">
                  <Button onClick={handleSave} disabled={saving}>
                   {saving ? <Loader2 className="mr-2 animate-spin" /> : <Save className="mr-2" />}
                   Save Changes
                </Button>
             </div>

           </CardContent>
         </Card>

         {/* Preprocessing Pipeline Configuration */}
         <PreprocessingPipeline 
            steps={preprocessingSteps} 
            onToggle={handleToggleStep}
            onReorder={setPreprocessingSteps}
         />

      </div>
    </div>
  );
};

export default SettingsPage;
