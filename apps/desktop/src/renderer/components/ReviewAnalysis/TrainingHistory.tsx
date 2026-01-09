import React, { useEffect, useState } from 'react';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Loader2, RefreshCcw } from 'lucide-react';
import { Button } from '@/components/ui/button';

interface TrainingLog {
  id: number;
  algorithm: string;
  accuracy: number;
  splitRatio: string;
  optimization: string | null;
  datasetSize: number;
  createdAt: string;
  hyperparameters: string;
}

export const TrainingHistory = () => {
  const [history, setHistory] = useState<TrainingLog[]>([]);
  const [loading, setLoading] = useState(false);

  const loadHistory = async () => {
    setLoading(true);
    try {
      const data = await window.electronAPI.invoke('analyze:history');
      setHistory(data);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadHistory();
  }, []);

  return (
    <Card className="h-full flex flex-col">
      <CardHeader className="flex flex-row items-center justify-between pb-2">
        <CardTitle className="text-lg">Training History</CardTitle>
        <Button variant="ghost" size="icon" onClick={loadHistory} disabled={loading}>
          <RefreshCcw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
        </Button>
      </CardHeader>
      <CardContent className="flex-1 overflow-auto">
        <div className="space-y-4">
          {history.length === 0 && !loading && (
             <p className="text-sm text-muted-foreground text-center py-8">No training history yet.</p>
          )}
          
          {history.map(log => (
            <div key={log.id} className="p-3 border rounded-lg bg-card/50 text-sm space-y-2">
              <div className="flex justify-between items-start">
                 <div className="font-semibold text-primary">{log.algorithm}</div>
                 <Badge variant="outline" className={log.accuracy > 0.8 ? "text-green-500 border-green-500" : ""}>
                    Accuracy: {(log.accuracy * 100).toFixed(1)}%
                 </Badge>
              </div>
              
              <div className="grid grid-cols-2 gap-2 text-xs text-muted-foreground">
                 <div>
                   <span className="opacity-70">Split:</span> {log.splitRatio}
                 </div>
                 <div>
                   <span className="opacity-70">Optimizer:</span> {log.optimization || 'None'}
                 </div>
                 <div>
                   <span className="opacity-70">Data:</span> {log.datasetSize} samples
                 </div>
                 <div>
                   <span className="opacity-70">Date:</span> {new Date(log.createdAt).toLocaleDateString()}
                 </div>
              </div>
              
              <div className="text-xs font-mono bg-muted p-1.5 rounded truncate" title={log.hyperparameters}>
                 {log.hyperparameters}
              </div>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
};
