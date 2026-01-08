import React, { useEffect, useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { Copy, RefreshCw, Check } from 'lucide-react';

const SettingsPage = () => {
  const [apiKey, setApiKey] = useState('');
  const [settings, setSettings] = useState<any>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    loadSettings();
  }, []);

  const loadSettings = async () => {
    try {
      const data = await window.electronAPI.getSettings();
      if (data) {
        setSettings(data);
        const key = await window.electronAPI.getApiKey();
        setApiKey(key);
      }
    } catch (error) {
      console.error('Failed to load settings', error);
    }
  };

  const handleRegenerateKey = async () => {
    if (confirm('Are you sure? Old key will stop working immediately.')) {
      const newKey = await window.electronAPI.regenerateApiKey();
      setApiKey(newKey);
    }
  };

  const copyToClipboard = () => {
    navigator.clipboard.writeText(apiKey);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="p-8 max-w-4xl mx-auto space-y-8 animate-in fade-in duration-500">
      <div>
        <h1 className="text-3xl font-heading font-bold tracking-tight text-foreground">Settings</h1>
        <p className="text-muted-foreground mt-2">Manage your API keys and application preferences.</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>API Configuration</CardTitle>
          <CardDescription>
            Use this key to connect the Chrome Extension to this Desktop App.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label>Local API Key</Label>
            <div className="flex gap-2">
              <Input 
                value={apiKey} 
                readOnly 
                className="font-mono bg-muted/50" 
              />
              <Button variant="outline" size="icon" onClick={copyToClipboard} title="Copy Key">
                {copied ? <Check className="h-4 w-4 text-green-500" /> : <Copy className="h-4 w-4" />}
              </Button>
              <Button variant="destructive" size="icon" onClick={handleRegenerateKey} title="Regenerate Key">
                <RefreshCw className="h-4 w-4" />
              </Button>
            </div>
            <p className="text-xs text-muted-foreground">
              Paste this key into the Chrome Extension popup to enable data syncing.
            </p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};

export default SettingsPage;
