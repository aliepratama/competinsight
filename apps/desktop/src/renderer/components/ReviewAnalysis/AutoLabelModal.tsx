import React, { useEffect, useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from '@/components/ui/button';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Badge } from '@/components/ui/badge';
import { Loader2, Brain, GitBranch, AlertCircle, CheckCircle, Play } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { ClusteringService } from '@/services/MLService';
import { MLService } from '@/services/MLService';

interface AutoLabelModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  unlabelledReviews: any[]; // { id, comment, ... }
  onApplyChanges: (changes: { id: string, sentiment: string }[]) => Promise<void>;
  projectId: string; // for filtering history
}

export const AutoLabelModal: React.FC<AutoLabelModalProps> = ({ 
    open, onOpenChange, unlabelledReviews, onApplyChanges, projectId 
}) => {
    
    const [mode, setMode] = useState<'classification' | 'clustering'>('classification');
    const [loading, setLoading] = useState(false);
    const [status, setStatus] = useState('');

    // --- Classification State ---
    const [historyLogs, setHistoryLogs] = useState<any[]>([]);
    const [selectedLogId, setSelectedLogId] = useState<string>('');
    const [classificationResults, setClassificationResults] = useState<{ id: string, sentiment: string, confidence: number }[]>([]);

    // --- Clustering State ---
    const [clusters, setClusters] = useState<Record<number, any[]>>({});
    const [clusterMapping, setClusterMapping] = useState<Record<number, string>>({ 0: 'Positif', 1: 'Netral', 2: 'Negatif' });
    const [metrics, setMetrics] = useState({ silhouette: 0, inertia: 0 });
    const [clusteringDone, setClusteringDone] = useState(false);

    useEffect(() => {
        if (open) {
            // Load history
            window.electronAPI.invoke('analyze:history').then((logs: any[]) => {
               // Optional: Filter by project if logs stored projectId? Currently they don't seem to.
               // Assuming global logs for now as per schema
               const validLogs = logs.filter(l => l.vocabulary && l.modelData);
               setHistoryLogs(validLogs);
               if (validLogs.length > 0) setSelectedLogId(validLogs[0].id.toString());
            });
            
            // Reset states
            setClassificationResults([]);
            setClusters({});
            setClusteringDone(false);
            setLoading(false);
        }
    }, [open]);

    // --- Handlers ---

    const handleRunClassification = async () => {
        const log = historyLogs.find(l => l.id.toString() === selectedLogId);
        if (!log) return;

        setLoading(true);
        setStatus('Loading model & vocabulary...');

        try {
            // 1. Reconstruct Model
            const mlService = MLService.fromJSON({
                algorithm: log.algorithm,
                labelMap: { 'Positif': 0, 'Netral': 1, 'Negatif': 2 }, // Infer or store in JSON?
                // Wait, modelData has the full state including maps if we serialized MLService.toJSON()
                ...JSON.parse(log.modelData)
            });

            // 2. Vectorize Unlabelled Data using Fixed Vocab
            setStatus('Vectorizing data...');
            const vocab = JSON.parse(log.vocabulary);
            
            // Call backend to vectorizing using specific vocab
            const vectors = await window.electronAPI.invoke('analyze:vectorize', unlabelledReviews, vocab, null);
            
            // 3. Predict Locally
            setStatus('Classifying...');
            const results = vectors.map((vec: number[], idx: number) => {
                const res = mlService.predict(vec);
                return {
                    id: unlabelledReviews[idx].id,
                    sentiment: res.label,
                    confidence: 0.8 // Dummy confidence or from predict if available
                };
            });

            setClassificationResults(results);

        } catch (e) {
            console.error(e);
            alert("Classification Error: " + e);
        } finally {
            setLoading(false);
            setStatus('');
        }
    };

    const handleRunClustering = async () => {
        if (unlabelledReviews.length < 3) {
            alert("Need at least 3 reviews for clustering.");
            return;
        }

        setLoading(true);
        setStatus('Preparing vectors for clustering...');
        
        try {
            // 1. Vectorize (Dynamic Vocab is fine for clustering, so 'analyze:prepare' logic)
            // But we need vectors for unlabelled only.
            const response = await window.electronAPI.invoke('analyze:prepareUnlabelled', unlabelledReviews, null);
            // response.samples has { features, ... }
            const vectors = response.samples.map((s: any) => s.features);

            // 2. Run K-Means (K=3 hardcoded for Pos/Neg/Neu target)
            setStatus('Running K-Means (K=3)...');
            const result = await ClusteringService.performKMeans(vectors, 3);
            
            setMetrics({
                silhouette: result.silhouette,
                inertia: result.inertia
            });

            // 3. Group reviews
            const newClusters: Record<number, any[]> = { 0: [], 1: [], 2: [] };
            result.clusters.forEach((clusterIdx: number, i: number) => {
                if (!newClusters[clusterIdx]) newClusters[clusterIdx] = [];
                newClusters[clusterIdx].push(unlabelledReviews[i]);
            });
            setClusters(newClusters);
            setClusteringDone(true);

        } catch (e) {
            console.error(e);
            alert("Clustering Error: " + e);
        } finally {
            setLoading(false);
            setStatus('');
        }
    };

    const handleApply = async () => {
        let changes: { id: string, sentiment: string }[] = [];

        if (mode === 'classification') {
            changes = classificationResults.map(r => ({ id: r.id, sentiment: r.sentiment }));
        } else {
            // Clustering
            Object.entries(clusters).forEach(([clusterIdx, items]) => {
                const sentiment = clusterMapping[Number(clusterIdx)];
                items.forEach(item => {
                    changes.push({ id: item.id, sentiment });
                });
            });
        }

        if (changes.length === 0) return;

        setLoading(true);
        setStatus('Applying changes to database...');
        try {
            await onApplyChanges(changes);
            onOpenChange(false);
        } catch (e) {
            alert("Failed to save: " + e);
        } finally {
            setLoading(false);
            setStatus('');
        }
    };

    // --- Render Helpers ---

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="max-w-4xl h-[85vh] flex flex-col p-0 gap-0">
                <DialogHeader className="px-6 py-4 border-b">
                    <DialogTitle>Auto-Label Unlabelled Reviews</DialogTitle>
                    <DialogDescription>
                        {unlabelledReviews.length} reviews waiting to be labelled. Choose a strategy below.
                    </DialogDescription>
                </DialogHeader>

                <Tabs value={mode} onValueChange={(v) => setMode(v as any)} className="flex-1 flex flex-col overflow-hidden min-h-0">
                    <div className="px-6 pt-4">
                        <TabsList className="grid w-full grid-cols-2">
                            <TabsTrigger value="classification">Classification (Supervised)</TabsTrigger>
                            <TabsTrigger value="clustering">Clustering (Unsupervised)</TabsTrigger>
                        </TabsList>
                    </div>

                    {/* === CLASSIFICATION === */}
                    <TabsContent value="classification" className="flex-1 overflow-hidden flex flex-col gap-4 p-6 pt-4 data-[state=inactive]:hidden">
                        <div className="flex gap-4 items-end">
                            <div className="flex-1 space-y-2">
                                <label className="text-sm font-medium">Select Trained Model</label>
                                <Select value={selectedLogId} onValueChange={setSelectedLogId}>
                                    <SelectTrigger>
                                        <SelectValue placeholder="Select a model from history" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {historyLogs.map(log => (
                                            <SelectItem key={log.id} value={log.id.toString()}>
                                                {log.algorithm} ({(log.accuracy * 100).toFixed(1)}% Acc) - {new Date(log.createdAt).toLocaleDateString()}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            </div>
                            <Button onClick={handleRunClassification} disabled={loading || !selectedLogId}>
                                {loading ? <Loader2 className="animate-spin mr-2" /> : <Play className="w-4 h-4 mr-2" />}
                                Run Classification
                            </Button>
                        </div>
                        
                        {classificationResults.length > 0 && (
                            <div className="flex-1 overflow-auto border rounded-md p-4 bg-muted/20">
                                <h4 className="text-sm font-semibold mb-2 flex items-center gap-2">
                                    <CheckCircle className="w-4 h-4 text-green-500" />
                                    Preview Results
                                </h4>
                                <div className="space-y-2">
                                    {classificationResults.slice(0, 5).map(r => (
                                        <div key={r.id} className="text-xs border-b pb-2 last:border-0">
                                            <div className="flex justify-between">
                                                 <span className="text-muted-foreground">{r.id.substring(0,6)}...</span>
                                                 <Badge variant={r.sentiment === 'Positif' ? 'default' : r.sentiment === 'Negatif' ? 'destructive' : 'secondary'}>
                                                     {r.sentiment}
                                                 </Badge>
                                            </div>
                                            <p className="mt-1 line-clamp-2 text-foreground/80">
                                                {unlabelledReviews.find(u => u.id === r.id)?.comment}
                                            </p>
                                        </div>
                                    ))}
                                    {classificationResults.length > 5 && (
                                        <div className="text-xs text-center text-muted-foreground pt-2">
                                            + {classificationResults.length - 5} more reviews processed
                                        </div>
                                    )}
                                </div>
                            </div>
                        )}
                    </TabsContent>

                    {/* === CLUSTERING === */}
                    <TabsContent value="clustering" className="flex-1 overflow-hidden flex flex-col gap-4 p-6 pt-4 data-[state=inactive]:hidden">
                        {!clusteringDone ? (
                             <div className="flex flex-col items-center justify-center flex-1 space-y-4 border rounded-md bg-muted/10 p-8 text-center h-full">
                                <Brain className="w-12 h-12 text-muted-foreground opacity-50" />
                                <div className="space-y-2">
                                    <h3 className="font-semibold">K-Means Clustering</h3>
                                    <p className="text-sm text-muted-foreground max-w-md mx-auto">
                                        Group your unlabelled reviews into 3 clusters based on similarity. 
                                        You can then assign a sentiment to each group manually.
                                    </p>
                                </div>
                                <Button onClick={handleRunClustering} disabled={loading}>
                                    {loading ? <Loader2 className="animate-spin mr-2" /> : <GitBranch className="w-4 h-4 mr-2" />}
                                    Start Clustering
                                </Button>
                             </div>
                        ) : (
                            <div className="flex-1 flex flex-col gap-4 overflow-hidden min-h-0">
                                {/* Metrics Bar */}
                                <div className="flex gap-4 p-3 bg-muted/50 rounded-lg text-sm shrink-0">
                                    <div className="flex-1 font-mono">
                                        <span className="text-muted-foreground">Silhouette Score:</span>
                                        <span className={`ml-2 font-bold ${metrics.silhouette > 0.5 ? 'text-green-600' : metrics.silhouette > 0.2 ? 'text-yellow-600' : 'text-red-600'}`}>
                                            {metrics.silhouette.toFixed(3)}
                                        </span>
                                    </div>
                                    <div className="flex-1 font-mono">
                                        <span className="text-muted-foreground">Inertia:</span>
                                        <span className="ml-2 font-bold">{metrics.inertia.toFixed(0)}</span>
                                    </div>
                                    <Button variant="ghost" size="sm" onClick={() => setClusteringDone(false)} className="h-auto p-0 text-muted-foreground">
                                        Reset
                                    </Button>
                                </div>

                                <ScrollArea className="flex-1 pr-4 -mr-4">
                                    <div className="grid grid-cols-1 gap-6 pr-4 pb-4">
                                        {[0, 1, 2].map(clusterIdx => (
                                            <Card key={clusterIdx} className="p-4 border-l-4 border-l-primary/50">
                                                <div className="flex justify-between items-start mb-4">
                                                    <div>
                                                        <h4 className="font-semibold text-lg">Cluster {clusterIdx + 1}</h4>
                                                        <span className="text-xs text-muted-foreground">{clusters[clusterIdx]?.length || 0} reviews</span>
                                                    </div>
                                                    <div className="flex items-center gap-2">
                                                        <span className="text-sm text-muted-foreground">Assign:</span>
                                                        <Select 
                                                            value={clusterMapping[clusterIdx]} 
                                                            onValueChange={(v) => setClusterMapping(prev => ({...prev, [clusterIdx]: v}))}
                                                        >
                                                            <SelectTrigger className="w-[120px] h-8">
                                                                <SelectValue />
                                                            </SelectTrigger>
                                                            <SelectContent>
                                                                <SelectItem value="Positif">Positif</SelectItem>
                                                                <SelectItem value="Negatif">Negatif</SelectItem>
                                                                <SelectItem value="Netral">Netral</SelectItem>
                                                            </SelectContent>
                                                        </Select>
                                                    </div>
                                                </div>
                                                
                                                <div className="space-y-2 bg-muted/30 p-3 rounded-md">
                                                    <p className="text-xs font-semibold text-muted-foreground uppercase">Sample Reviews</p>
                                                    {clusters[clusterIdx] && clusters[clusterIdx].length > 0 ? (
                                                        clusters[clusterIdx].slice(0, 3).map((r: any) => (
                                                            <div key={r.id} className="text-xs text-foreground/80 border-b last:border-0 border-border/50 pb-1">
                                                                "{r.comment.substring(0, 200)}{r.comment.length > 200 ? '...' : ''}"
                                                            </div>
                                                        ))
                                                    ) : (
                                                        <p className="text-xs text-muted-foreground italic">No sample reviews available</p>
                                                    )}
                                                </div>
                                            </Card>
                                        ))}
                                    </div>
                                </ScrollArea>
                            </div>
                        )}
                    </TabsContent>
                </Tabs>

                <DialogFooter className="p-6 border-t bg-background mt-auto">
                    <div className="flex items-center mr-auto text-xs text-muted-foreground">
                        {status && (
                             <>
                                <Loader2 className="w-3 h-3 animate-spin mr-2" />
                                {status}
                             </>
                        )}
                    </div>
                    <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
                    <Button onClick={handleApply} disabled={loading || (!classificationResults.length && !clusteringDone)}>
                        Apply Labels
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
};
