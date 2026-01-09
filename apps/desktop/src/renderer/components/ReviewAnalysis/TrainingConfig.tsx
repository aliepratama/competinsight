import React, { useEffect, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Slider } from '@/components/ui/slider';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Separator } from '@/components/ui/separator';

interface TrainingConfigProps {
  splitRatio: { train: number; val: number; test: number };
  onSplitChange: (newSplit: { train: number; val: number; test: number }) => void;
  optimization: 'None' | 'Grid' | 'Random';
  onOptimizationChange: (val: 'None' | 'Grid' | 'Random') => void;
  algorithm: string;
  hyperparameters: any;
  onParamsChange: (params: any) => void;
}

export const TrainingConfig: React.FC<TrainingConfigProps> = ({
  splitRatio,
  onSplitChange,
  optimization,
  onOptimizationChange,
  algorithm,
  hyperparameters,
  onParamsChange
}) => {
  
  // Helper to handle slider changes while keeping sum = 100
  // Simplified for MVP: User inputs numbers manually, or simplified sliders. 
  // Let's use keyed inputs for precision, with validation visual.
  
  const handleSplitInput = (key: 'train' | 'val' | 'test', val: string) => {
    const num = parseInt(val) || 0;
    onSplitChange({ ...splitRatio, [key]: num });
  };

  const totalSplit = splitRatio.train + splitRatio.val + splitRatio.test;
  const isSplitValid = totalSplit === 100;

  // Dynamic Hyperparameters based on Algo
  // Naive Bayes usually has no hyperparameters exposed in basic node-nlp
  // DT: maxDepth, minSamplesLeaf
  // RF: nEstimators, maxDepth
  
  const renderParamInputs = () => {
    if (algorithm === 'Naive Bayes') {
      return <p className="text-sm text-muted-foreground">No configurable hyperparameters for Naive Bayes.</p>;
    }

    if (algorithm === 'Neural Network') {
       const isOpt = optimization !== 'None';
       return (
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Epochs {isOpt && <span className="text-xs text-muted-foreground">(comma separated)</span>}</Label>
              <Input 
                type={isOpt ? "text" : "number"}
                value={hyperparameters.epochs || (isOpt ? "20, 50" : 50)} 
                onChange={e => onParamsChange({...hyperparameters, epochs: isOpt ? e.target.value : Number(e.target.value)})}
                placeholder={isOpt ? "e.g. 20, 50, 100" : "50"}
              />
            </div>
            <div className="space-y-2">
              <Label>Batch Size {isOpt && <span className="text-xs text-muted-foreground">(comma separated)</span>}</Label>
              <Input 
                type={isOpt ? "text" : "number"}
                value={hyperparameters.batchSize || (isOpt ? "16, 32" : 32)} 
                onChange={e => onParamsChange({...hyperparameters, batchSize: isOpt ? e.target.value : Number(e.target.value)})}
                 placeholder={isOpt ? "e.g. 16, 32" : "32"}
              />
            </div>
          </div>
       );
    }

    const isOptimizationEnabled = optimization !== 'None';
    const hint = isOptimizationEnabled ? "(comma separated for search)" : "(single value)";

    return (
      <div className="grid grid-cols-2 gap-4">
        {(algorithm === 'Decision Tree' || algorithm === 'Random Forest') && (
          <div className="space-y-2">
            <Label>Max Depth <span className="text-xs text-muted-foreground">{hint}</span></Label>
            <Input 
              value={hyperparameters.maxDepth || ''} 
              onChange={e => onParamsChange({...hyperparameters, maxDepth: e.target.value})}
              placeholder={isOptimizationEnabled ? "10, 20, 30" : "10"}
            />
          </div>
        )}
        
        {algorithm === 'Decision Tree' && (
           <div className="space-y-2">
            <Label>Min Samples Leaf <span className="text-xs text-muted-foreground">{hint}</span></Label>
            <Input 
              value={hyperparameters.minSamplesLeaf || ''} 
              onChange={e => onParamsChange({...hyperparameters, minSamplesLeaf: e.target.value})}
              placeholder={isOptimizationEnabled ? "2, 5, 10" : "2"}
            />
          </div>
        )}

        {algorithm === 'Random Forest' && (
           <div className="space-y-2">
            <Label>N Estimators <span className="text-xs text-muted-foreground">{hint}</span></Label>
            <Input 
              value={hyperparameters.nEstimators || ''} 
              onChange={e => onParamsChange({...hyperparameters, nEstimators: e.target.value})}
              placeholder={isOptimizationEnabled ? "10, 50, 100" : "50"}
            />
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-lg">Data Management</CardTitle>
          <CardDescription>Configure how data is split for training.</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex items-center gap-4">
            <div className="space-y-2 flex-1">
              <Label>Train (%)</Label>
              <Input type="number" value={splitRatio.train} onChange={e => handleSplitInput('train', e.target.value)} />
            </div>
            <div className="space-y-2 flex-1">
              <Label>Validation (%)</Label>
              <Input type="number" value={splitRatio.val} onChange={e => handleSplitInput('val', e.target.value)} />
            </div>
            <div className="space-y-2 flex-1">
              <Label>Test (%)</Label>
              <Input type="number" value={splitRatio.test} onChange={e => handleSplitInput('test', e.target.value)} />
            </div>
          </div>
          {!isSplitValid && (
            <p className="text-destructive text-sm mt-2">Total split must equal 100% (Current: {totalSplit}%)</p>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-lg">Model Setup</CardTitle>
          <CardDescription>Optimization and Hyperparameters</CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="space-y-2">
            <Label>Optimization Strategy</Label>
            <Select value={optimization} onValueChange={(v: any) => onOptimizationChange(v)}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="None">None (Single Train)</SelectItem>
                <SelectItem value="Grid">Grid Search</SelectItem>
                <SelectItem value="Random">Random Search</SelectItem>
              </SelectContent>
            </Select>
          </div>
          
          <Separator />
          
          <div className="space-y-4">
            <Label className="text-base font-semibold">Hyperparameters ({algorithm})</Label>
            {renderParamInputs()}
          </div>
        </CardContent>
      </Card>
    </div>
  );
};
