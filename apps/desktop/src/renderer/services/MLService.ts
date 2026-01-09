import { GaussianNB } from 'ml-naivebayes';
import { DecisionTreeClassifier } from 'ml-cart';
import { RandomForestClassifier } from 'ml-random-forest';

export type AlgorithmType = 'Naive Bayes' | 'Decision Tree' | 'Random Forest';

export interface TrainOptions {
  algorithm: AlgorithmType;
  hyperparameters?: any;
}

export interface PredictionResult {
  label: string;
  confidence?: number;
}

export class MLService {
  private model: any;
  private algorithm: AlgorithmType | null = null;
  private labelMap: Record<string, number> = {};
  private reverseLabelMap: Record<number, string> = {};

  async train(data: { features: number[]; label: string }[], options: TrainOptions) {
    this.algorithm = options.algorithm;
    
    // Prepare data with Label Encoding
    const uniqueLabels = Array.from(new Set(data.map(d => d.label)));
    this.labelMap = {};
    this.reverseLabelMap = {};
    uniqueLabels.forEach((l, i) => {
       this.labelMap[l] = i;
       this.reverseLabelMap[i] = l;
    });

    const features = data.map(d => d.features);
    const labels = data.map(d => this.labelMap[d.label]);

    console.log(`[MLService] Training ${this.algorithm} with ${data.length} samples...`);
    console.log(`[MLService] Labels mapped:`, this.labelMap);

    switch (this.algorithm) {
      case 'Naive Bayes':
        console.log("Initializing GaussianNB...");
        try {
           this.model = new GaussianNB();
           this.model.train(features, labels);
        } catch (nbError) {
           console.error("GaussianNB Error:", nbError);
           throw nbError;
        }
        break;

      case 'Decision Tree':
        // hyperparameters: maxDepth, minNumSamples, gainFunction, etc.
        const dtOptions = {
          maxDepth: options.hyperparameters?.maxDepth || 10,
          minNumSamples: options.hyperparameters?.minNumSamples || 3,
        };
        this.model = new DecisionTreeClassifier(dtOptions);
        this.model.train(features, labels);
        break;

      case 'Random Forest':
        const rfOptions = {
          nEstimators: options.hyperparameters?.nEstimators || 10,
          maxDepth: options.hyperparameters?.maxDepth || 10,
          seed: options.hyperparameters?.seed || 42,
          useSampleBagging: true
        };
        this.model = new RandomForestClassifier(rfOptions);
        this.model.train(features, labels);
        break;

      default:
        throw new Error(`Algorithm ${this.algorithm} not supported.`);
    }

    console.log(`[MLService] Training complete.`);
    return this.model;
  }

  predict(features: number[]): PredictionResult {
    if (!this.model) throw new Error("Model not trained");

    let prediction: any;

    try {
        switch (this.algorithm) {
        case 'Naive Bayes':
        case 'Decision Tree':
        case 'Random Forest':
            // All these libs return the integer class index (or array of them)
            const result = this.model.predict([features]);
            // Result might be single value or array depending on lib version/config
            // ml-naivebayes -> [idx]
            // ml-cart -> [idx]
            prediction = Array.isArray(result) ? result[0] : result;
            break;
            
        default:
            return { label: 'Unknown' };
        }
    } catch (e) {
        console.error("Prediction error:", e);
        return { label: 'Error' };
    }

    // Decode label
    const labelStr = this.reverseLabelMap[Number(prediction)] || String(prediction);
    return { label: labelStr };
  }
}
