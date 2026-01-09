import React, { useEffect, useState } from 'react';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Loader2, RefreshCcw, Trash2, PlayCircle } from 'lucide-react';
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
  modelData?: string;
  vocabulary?: string;
}

interface TrainingHistoryProps {
  onTryModel?: (log: TrainingLog) => void;
}

export const TrainingHistory = ({ onTryModel }: TrainingHistoryProps) => {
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

  const handleDelete = async (id: number) => {
    if (!confirm("Are you sure you want to delete this model history?")) return;
    try {
        await window.electronAPI.invoke('analyze:deleteLog', id);
        loadHistory();
    } catch (e) {
        console.error("Delete failed", e);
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
            <div key={log.id} className="p-3 border rounded-lg bg-card/50 text-sm space-y-2 group relative">
              <div className="flex justify-between items-start pr-6">
                 <div className="font-semibold text-primary">{log.algorithm}</div>
                 <div className='flex gap-2 items-center'>
                    <Badge variant="outline" className={log.accuracy > 0.8 ? "text-green-500 border-green-500" : ""}>
                        {(log.accuracy * 100).toFixed(1)}%
                    </Badge>
                 </div>
              </div>
              
              <Button 
                variant="ghost" 
                size="icon" 
                className="absolute top-2 right-2 h-6 w-6 text-muted-foreground hover:text-destructive"
                onClick={() => handleDelete(log.id)}
              >
                  <Trash2 className="w-3 h-3" />
              </Button>
              
              <div className="grid grid-cols-2 gap-2 text-xs text-muted-foreground">
                 <div>
                   <span className="opacity-70">Split:</span> {log.splitRatio}
                 </div>
                 <div>
                   <span className="opacity-70">Data:</span> {log.datasetSize}
                 </div>
                 <div className="col-span-2">
                   <span className="opacity-70">Date:</span> {new Date(log.createdAt).toLocaleDateString()}
                 </div>
              </div>
              
              {onTryModel && log.modelData && (
                  <Button size="sm" variant="secondary" className="w-full mt-2 h-7 text-xs" onClick={() => {
                      console.log("Try button clicked for log:", log.id);
                      onTryModel(log);
                  }}>
                      <PlayCircle className="w-3 h-3 mr-2" />
                      Try this model
                  </Button>
              )}
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
};
