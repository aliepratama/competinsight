import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Button } from '@/components/ui/button';
import { Loader2, Play, PlayCircle } from 'lucide-react';
// import { PreprocessingPipeline } from '../components/ReviewAnalysis/PreprocessingPipeline'; // Moved to Settings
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
  const [globalConfig, setGlobalConfig] = useState<any>(null);
  
  useEffect(() => {
     window.electronAPI.invoke('config:getSentiment').then(setGlobalConfig);
  }, []);

  const [selectedAlgo, setSelectedAlgo] = useState('Random Forest');
  const [splitRatio, setSplitRatio] = useState({ train: 80, val: 10, test: 10 });
  const [optimization, setOptimization] = useState<'None' | 'Grid' | 'Random'>('None');
  const [hyperparameters, setHyperparameters] = useState<any>({});
  const [training, setTraining] = useState(false);
  const [trainResult, setTrainResult] = useState<any>(null);

  // Training Results State
  const [vocab, setVocab] = useState<string[]>([]);
  const [activeModel, setActiveModel] = useState<MLService | null>(null);
  const [activeLog, setActiveLog] = useState<any>(null); // Store metadata
  const [view, setView] = useState<'lab' | 'try'>('lab');

  // ... (existing code)

  const handleTrain = async () => {
    setTraining(true);
    setTrainResult(null);
    setActiveModel(null);
    try {
      // 1. Prepare Data with Vocab
      const preprocessing = globalConfig?.preprocessing || {
         lowercase: true, removeNonChar: true, tokenize: true, removeStopwords: true, stemming: true
      };
      
      // FIX: Handle new return structure { samples, vocab }
      const response = await window.electronAPI.invoke('analyze:prepare', reviews, preprocessing);
      
      const preparedData = response.samples || response; // Fallback if backend wasn't updated in time/cached
      const vocabulary = response.vocab || [];
      setVocab(vocabulary);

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
          const trainingSet = trainData.map((d: any) => ({ features: d.features, label: d.label }));
          
          let algoName = selectedAlgo;
          if (algoName === 'Neural Network') algoName = 'Random Forest'; 
          
          await mlService.train(trainingSet, { 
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
              hits = preds.filter((p: any) => p.actual === p.predicted).length;
          }
          return { accuracy: evalSet.length > 0 ? hits / evalSet.length : 0, model: mlService };
      };

      // 3. Generate Combinations (Skip for NB)
      const parse = (v: any, def: number) => {
         if (optimization === 'None') return [Number(v) || def];
         return String(v).split(',').map(s => Number(s.trim()) || def).filter(n => !isNaN(n));
      };
      
      let combinations: any[] = [];
      
      if (selectedAlgo === 'Naive Bayes') {
          combinations = [{}]; // No params
      } else {
          const epochList = parse(hyperparameters.epochs, 50);
          const batchList = parse(hyperparameters.batchSize, 32);
          epochList.forEach(e => batchList.forEach(b => combinations.push({ epochs: e, batchSize: b })));
      }
      
      if (optimization === 'Random' && combinations.length > 5) {
         combinations = combinations.sort(() => Math.random() - 0.5).slice(0, 5); 
      }
      
      console.log(`Starting training with ${combinations.length} configs.`);
      
      let bestAcc = -1;
      let bestModelInstance: MLService | null = null;
      let bestParams: any = {};

      for (const params of combinations) {
         const res = await runTraining(params);
         if (res.accuracy > bestAcc) {
            bestAcc = res.accuracy;
            bestModelInstance = res.model;
            bestParams = params;
         }
      }

      // 4. Final Eval on Test
      let finalAccuracy = bestAcc;
      if (testData.length > 0 && bestModelInstance) {
          const preds = await Promise.all(testData.map(async (item: any) => {
             const res = await bestModelInstance!.classify(item.features);
             return { actual: item.label, predicted: res[0].label };
          }));
          const hits = preds.filter((p: any) => p.actual === p.predicted).length;
          finalAccuracy = hits / testData.length;
      }

      setTrainResult({ accuracy: finalAccuracy, bestParams });
      setActiveModel(bestModelInstance); 
      
      // Set active log from current training run
      setActiveLog({
          algorithm: selectedAlgo,
          accuracy: finalAccuracy,
          splitRatio: `${splitRatio.train}:${splitRatio.val}:${splitRatio.test}`,
          datasetSize: reviews.length,
          hyperparameters: JSON.stringify(bestParams)
      });

      // 5. Log with Serialization
      const serializedModel = bestModelInstance ? JSON.stringify(bestModelInstance.toJSON()) : '';
      // FIX: Use local 'vocabulary' variable, not state 'vocab' which might not be updated yet
      const serializedVocab = JSON.stringify(vocabulary);

      await window.electronAPI.invoke('analyze:log', {
        algorithm: selectedAlgo === 'Neural Network' ? 'Neural Network (ml5.js)' : selectedAlgo,
        accuracy: finalAccuracy,
        splitRatio: `${splitRatio.train}:${splitRatio.val}:${splitRatio.test}`,
        hyperparameters: JSON.stringify(bestParams),
        optimization: optimization,
        datasetSize: reviews.length,
        modelData: serializedModel,
        vocabulary: serializedVocab
      });
      
    } catch (e) {
      console.error(e);
      alert('Training Failed: ' + e);
    } finally {
      setTraining(false);
    }
  };



  // Playground State
  const [testText, setTestText] = useState('');
  const [testResult, setTestResult] = useState<any>(null);
  const [testing, setTesting] = useState(false);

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



  const handleHistoryModel = (log: any) => {
      console.log("handleHistoryModel called with:", log);
      // alert("Loading model..."); // Debugging feedback
      try {
          if (!log.modelData || !log.vocabulary) {
              console.warn("Missing modelData or vocabulary");
              alert("This history log does not contain a saved model.");
              return;
          }
          
          console.log("Parsing modelData...");
          const modelJson = JSON.parse(log.modelData);
          console.log("Restoring model from JSON...", modelJson);
          const restoredModel = MLService.fromJSON(modelJson);
          console.log("Parsing vocabulary...");
          const restoredVocab = JSON.parse(log.vocabulary);
          
          setActiveModel(restoredModel);
          setVocab(restoredVocab);
          
          console.log("Switching view to 'try'");
          setView('try');
      } catch (e) {
          console.error("Error loading model:", e);
          alert("Failed to load model from history: " + e);
      }
  };

  // ... handleTestModel ...

  const handleTestModel = async () => {
      if (!testText || !activeModel) return;
      
      if (vocab.length === 0) {
          alert("Cannot predict with an empty vocabulary. Please retrain a new model.");
          return;
      }

      setTesting(true);
      try {
        // 1. Preprocess input using same pipeline
        const config = globalConfig?.preprocessing || {};
        // analyze:preprocess returns Promise<string[]> (tokens)
        const tokens = await window.electronAPI.invoke('analyze:preprocess', testText, config);
        
        // 2. Vectorize using stored Vocab (Bag of Words)
        const features = vocab.map(term => tokens.includes(term) ? 1 : 0);
        
        // 3. Predict
        const result = await activeModel.classify(features);
        setTestResult(result[0]);
      } catch (e) {
        console.error(e);
        alert("Prediction error: " + e);
      } finally {
        setTesting(false);
      }
  };

  if (view === 'try') {
      return (
         <div className="p-8 max-w-7xl mx-auto space-y-6 animate-in slide-in-from-right min-h-screen">

             {/* App Bar / Header for Try Page */}
             <div className="flex flex-col gap-1 pb-4 border-b">
                 <Button variant="ghost" size="sm" onClick={() => setView('lab')} className="w-fit p-0 h-auto text-muted-foreground/60 hover:text-foreground font-normal hover:bg-transparent">
                    ← Back to Training Lab
                 </Button>
                 <div>
                    <h2 className="text-2xl font-bold tracking-tight">Try Model Playground</h2>
                    <p className="text-muted-foreground">{activeLog ? `Testing with ${activeLog.algorithm}` : 'Testing Model'}</p>
                 </div>
             </div>

             <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                 {/* Input Area - Spans 2 cols */}
                 <Card className="md:col-span-2 flex flex-col">
                     <CardHeader>
                         <CardTitle>Input Text</CardTitle>
                         <CardDescription>Enter a review comment to classify.</CardDescription>
                     </CardHeader>
                     <CardContent className="flex-1 flex flex-col gap-4">
                         <textarea 
                             className="w-full flex-1 p-4 rounded-md border border-input bg-background resize-none focus:outline-none focus:ring-2 focus:ring-ring min-h-[200px] no-drag-region"
                             placeholder="Example: Produk ini sangat bagus, pengiriman cepat."
                             value={testText}
                             onChange={e => setTestText(e.target.value)}
                         />
                         <div className="flex justify-end">
                            <Button onClick={handleTestModel} disabled={testing || !testText} size="lg">
                                {testing ? <Loader2 className="mr-2 animate-spin" /> : <PlayCircle className="mr-2 h-5 w-5" />}
                                Analyze Sentiment
                            </Button>
                         </div>
                     </CardContent>
                 </Card>

                 {/* Result Area - Spans 1 col */}
                 <div className="space-y-6">
                     <Card className="h-full">
                         <CardHeader>
                             <CardTitle>Analysis Result</CardTitle>
                         </CardHeader>
                         <CardContent className="space-y-6">
                             {testResult ? (
                                 <div className="space-y-6 animate-in fade-in zoom-in-95 duration-300">
                                     <div className="text-center space-y-2">
                                         <div className="text-sm font-medium text-muted-foreground uppercase tracking-wider">Prediction</div>
                                         <div className={`text-4xl font-black tracking-tight ${
                                             testResult.label === 'Positif' ? 'text-green-500' :
                                             testResult.label === 'Negatif' ? 'text-red-500' :
                                             'text-gray-500'
                                         }`}>
                                             {testResult.label}
                                         </div>
                                     </div>
                                     
                                     <div className="space-y-2">
                                         <div className="flex justify-between text-sm">
                                             <span className="text-muted-foreground">Confidence Score</span>
                                             <span className="font-mono font-bold">{(testResult.confidence * 100).toFixed(1)}%</span>
                                         </div>
                                         <div className="h-2 w-full bg-secondary rounded-full overflow-hidden">
                                             <div 
                                                className={`h-full transition-all duration-500 ease-out ${
                                                     testResult.label === 'Positif' ? 'bg-green-500' :
                                                     testResult.label === 'Negatif' ? 'bg-red-500' :
                                                     'bg-gray-500'
                                                }`}
                                                style={{ width: `${testResult.confidence * 100}%` }} 
                                             />
                                         </div>
                                     </div>
                                 </div>
                             ) : (
                                 <div className="h-40 flex items-center justify-center text-muted-foreground text-sm italic border-2 border-dashed rounded-lg">
                                     Run analysis to see results
                                 </div>
                             )}
                         </CardContent>
                     </Card>
                     
                     {/* Debug Info or Token Visualizer */}
                     <Card>
                         <CardHeader className="pb-2">
                            <CardTitle className="text-sm">Model Details</CardTitle>
                         </CardHeader>
                         <CardContent className="text-xs space-y-2">
                             <div className="flex justify-between">
                                 <span className="text-muted-foreground">Vocabulary Size:</span>
                                 <span className="font-mono">{vocab.length} terms</span>
                             </div>
                             <div className="flex justify-between">
                                 <span className="text-muted-foreground">Algorithm:</span>
                                 <span className="font-medium">{activeModel ? (activeModel as any).algorithm : 'N/A'}</span>
                             </div>
                         </CardContent>
                     </Card>
                 </div>
             </div>
         </div>
      );
  }

  return (
    <div className="p-8 max-w-7xl mx-auto space-y-8 min-h-screen pb-20 animate-in fade-in duration-500">
      {/* ... header ... */}
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-heading font-bold tracking-tight text-foreground">Training Lab</h1>
          <p className="text-muted-foreground mt-1">Train and optimize machine learning models.</p>
        </div>
      </div>

      <div className="space-y-8 animate-in slide-in-from-right duration-300">
         <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
            <div className="space-y-6">
               {/* ... config cards ... */}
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
                      <div className="flex justify-between items-start">
                          <div>
                              <h3 className="text-lg font-bold text-green-700 dark:text-green-400">Training Complete!</h3>
                              <p>Accuracy: {(trainResult.accuracy * 100).toFixed(2)}%</p>
                              {selectedAlgo !== 'Naive Bayes' && trainResult.bestParams && (
                                 <div className="text-xs text-muted-foreground mt-2 font-mono">
                                    Best: {JSON.stringify(trainResult.bestParams)}
                                 </div>
                              )}
                          </div>
                          <Button size="sm" variant="outline" className="bg-background" onClick={() => setView('try')}>
                              Try Model
                          </Button>
                      </div>
                   </CardContent>
                 </Card>
              )}
            </div>
            
            <div className="space-y-6">
               <TrainingHistory onTryModel={handleHistoryModel} />
            </div>
         </div>
      </div>
    </div>
  );
}; // End Component

export default TrainingLabPage;
