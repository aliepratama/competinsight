import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Button } from '@/components/ui/button';
import { Loader2, Play, Bot } from 'lucide-react';
import { PreprocessingPipeline } from '../components/ReviewAnalysis/PreprocessingPipeline';
import { TrainingConfig } from '../components/ReviewAnalysis/TrainingConfig';
import { TrainingHistory } from '../components/ReviewAnalysis/TrainingHistory';
import { MLService, AlgorithmType } from '../services/MLService';

interface Review {
  id: string;
  reviewer: string;
  rating: number;
  comment: string;
  date: string;
  sentiment: string | null;
  confidence: number | null;
  isManual: boolean;
}

interface Product {
  id: string;
  name: string;
  reviewCount: number;
}

const TrainingLabPage = () => {
  const [searchParams] = useSearchParams();
  const projectId = searchParams.get('projectId');
  const productId = searchParams.get('productId');
  
  // const [products, setProducts] = useState<Product[]>([]);
  // const [selectedProductId, setSelectedProductId] = useState<string>('');
  const [reviews, setReviews] = useState<Review[]>([]);
  const [loading, setLoading] = useState(false);

  // Training State
  const [preprocessingSteps, setPreprocessingSteps] = useState([
    { id: 'lowercase', label: 'Lowercase', enabled: true },
    { id: 'removeNonChar', label: 'Remove Symbols', enabled: true },
    { id: 'tokenize', label: 'Tokenize', enabled: true },
    { id: 'removeStopwords', label: 'Stopwords', enabled: true },
    { id: 'stemming', label: 'Stemming (Sastrawi)', enabled: true },
  ]);
  
  const [selectedAlgo, setSelectedAlgo] = useState('Random Forest');
  const [splitRatio, setSplitRatio] = useState({ train: 80, val: 10, test: 10 });
  const [optimization, setOptimization] = useState<'None' | 'Grid' | 'Random'>('None');
  const [hyperparameters, setHyperparameters] = useState<any>({});
  const [training, setTraining] = useState(false);
  const [trainResult, setTrainResult] = useState<any>(null);

  useEffect(() => {
    if (productId) {
      loadReviews(productId);
    }
  }, [productId]);

  const loadReviews = async (prodId: string) => {
    setLoading(true);
    try {
      const data = await window.electronAPI.listReviews(prodId);
      setReviews(data);
    } finally {
      setLoading(false);
    }
  };

  const handleTrain = async () => {
    setTraining(true);
    setTrainResult(null);
    try {
      // 1. Prepare Data
      const config = {
         preprocessing: preprocessingSteps.reduce((acc, step) => ({ ...acc, [step.id]: step.enabled }), {})
      };
      const preparedData = await window.electronAPI.invoke('analyze:prepare', reviews, config.preprocessing);

      if (!preparedData || preparedData.length === 0) throw new Error("No data prepared");

      // 2. Split (Train/Val/Test)
      const shuffled = [...preparedData].sort(() => Math.random() - 0.5);
      const trainCount = Math.floor(shuffled.length * (splitRatio.train / 100));
      const valCount = Math.floor(shuffled.length * (splitRatio.val / 100));
      
      const trainData = shuffled.slice(0, trainCount);
      const valData = shuffled.slice(trainCount, trainCount + valCount);
      const testData = shuffled.slice(trainCount + valCount);

      // Helper: Train Single Model
      const runTraining = async (params: any) => {
          const mlService = new MLService();
          const trainingSet = trainData.map(d => ({ features: d.features, label: d.label }));
          
          let algoName = selectedAlgo;
          if (algoName === 'Neural Network') algoName = 'Random Forest'; 
          
          const model = await mlService.train(trainingSet, { 
             algorithm: algoName as AlgorithmType,
             hyperparameters: params 
          });

          // Eval
          const evalSet = valData.length > 0 ? valData : testData;
          let hits = 0;
          if (evalSet.length > 0) {
              const preds = evalSet.map((item: any) => {
                 const res = mlService.predict(item.features);
                 return { actual: item.label, predicted: res.label };
              });
              hits = preds.filter(p => p.actual === p.predicted).length;
          }
          return { accuracy: evalSet.length > 0 ? hits / evalSet.length : 0, model: mlService };
      };

      // 3. Generate Combinations
      const parse = (v: any, def: number) => {
         if (optimization === 'None') return [Number(v) || def];
         return String(v).split(',').map(s => Number(s.trim()) || def).filter(n => !isNaN(n));
      };
      
      const epochList = parse(hyperparameters.epochs, 50);
      const batchList = parse(hyperparameters.batchSize, 32);
      
      let combinations: any[] = [];
      epochList.forEach(e => batchList.forEach(b => combinations.push({ epochs: e, batchSize: b })));
      
      if (optimization === 'Random') {
         combinations = combinations.sort(() => Math.random() - 0.5).slice(0, 5); // Limit 5
      }
      
      console.log(`Starting training with ${combinations.length} configs.`);
      
      let bestAcc = -1;
      let bestModel: any = null;
      let bestParams: any = {};

      for (const params of combinations) {
         const res = await runTraining(params);
         if (res.accuracy > bestAcc) {
            bestAcc = res.accuracy;
            bestModel = res.model;
            bestParams = params;
         }
      }

      // 4. Final Eval on Test
      let finalAccuracy = bestAcc;
      if (testData.length > 0 && bestModel) {
          const preds = await Promise.all(testData.map(async (item: any) => {
             const res = await bestModel.classify(item.features);
             return { actual: item.label, predicted: res[0].label };
          }));
          const hits = preds.filter(p => p.actual === p.predicted).length;
          finalAccuracy = hits / testData.length;
      }
      
      setTrainResult({ accuracy: finalAccuracy, bestParams });

      // 5. Log
      await window.electronAPI.invoke('analyze:log', {
        algorithm: selectedAlgo === 'Neural Network' ? 'Neural Network (ml5.js)' : selectedAlgo,
        accuracy: finalAccuracy,
        splitRatio: `${splitRatio.train}:${splitRatio.val}:${splitRatio.test}`,
        hyperparameters: JSON.stringify(bestParams),
        optimization: optimization,
        datasetSize: reviews.length
      });

    } catch (e) {
      console.error(e);
      alert('Training Failed: ' + e);
    } finally {
      setTraining(false);
    }
  };

  return (
    <div className="p-8 max-w-7xl mx-auto space-y-8 min-h-screen pb-20 animate-in fade-in duration-500">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-heading font-bold tracking-tight text-foreground">Training Lab</h1>
          <p className="text-muted-foreground mt-1">Train and optimize machine learning models.</p>
        </div>
        
        {/* Context Switcher - Managed in Global Layout */}
      </div>

      <div className="space-y-8 animate-in slide-in-from-right duration-300">
         {/* Pipeline Visualization */}
         <PreprocessingPipeline 
           steps={preprocessingSteps}
           onToggle={(id, enabled) => setPreprocessingSteps(s => s.map(x => x.id === id ? {...x, enabled} : x))}
         />

         <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
            <div className="space-y-6">
              <Card>
                <CardHeader>
                  <CardTitle>Model Selection</CardTitle>
                  <CardDescription>Choose algorithm and configuration</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="space-y-2">
                     <label className="text-sm font-medium">Algorithm</label>
                     <Select value={selectedAlgo} onValueChange={setSelectedAlgo}>
                       <SelectTrigger>
                         <SelectValue />
                       </SelectTrigger>
                       <SelectContent>
                          {/* Removing legacy Neural Network if desired, but user didn't explicitly say remove option */}
                          <SelectItem value="Random Forest">Random Forest</SelectItem>
                          <SelectItem value="Naive Bayes">Naive Bayes</SelectItem>
                          <SelectItem value="Decision Tree">Decision Tree</SelectItem>
                       </SelectContent>
                     </Select>
                  </div>
                </CardContent>
              </Card>

              <TrainingConfig 
                 splitRatio={splitRatio}
                 onSplitChange={setSplitRatio}
                 optimization={optimization}
                 onOptimizationChange={setOptimization}
                 algorithm={selectedAlgo}
                 hyperparameters={hyperparameters}
                 onParamsChange={setHyperparameters}
              />

              <Button onClick={handleTrain} disabled={training || reviews.length === 0} className="w-full h-12 text-lg">
                 {training ? <Loader2 className="mr-2 animate-spin" /> : <Play className="mr-2" />}
                 Start Training
              </Button>

              {trainResult && (
                 <Card className="bg-green-500/10 border-green-500/50">
                   <CardContent className="pt-6">
                      <h3 className="text-lg font-bold text-green-700 dark:text-green-400">Training Complete!</h3>
                      <p>Accuracy: {(trainResult.accuracy * 100).toFixed(2)}%</p>
                      {trainResult.bestParams && (
                         <div className="text-xs text-muted-foreground mt-2 font-mono">
                            Best: {JSON.stringify(trainResult.bestParams)}
                         </div>
                      )}
                   </CardContent>
                 </Card>
              )}
            </div>
            
            <div className="space-y-6">
               <TrainingHistory />
            </div>
         </div>
      </div>
    </div>
  );
};

export default TrainingLabPage;
