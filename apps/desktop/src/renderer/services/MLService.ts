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
    const combinedMap = this.reverseLabelMap || {};
    let labelStr = combinedMap[Number(prediction)] || String(prediction);
    
    if (String(prediction) === '-1') {
        labelStr = 'Unknown';
    }
    
    return { label: labelStr };
  }

  // Adapter for ml5 interface compatibility
  async classify(features: number[]) {
     const result = this.predict(features);
     // Mock confidence for now as these libs don't always return probability easily
     return [{ label: result.label, confidence: 1.0 }];
  }

  toJSON() {
      if (!this.model) return null;
      return {
          algorithm: this.algorithm,
          labelMap: this.labelMap,
          reverseLabelMap: this.reverseLabelMap,
          modelState: this.model.toJSON() 
      };
  }

  static fromJSON(json: any): MLService {
      const service = new MLService();
      service.algorithm = json.algorithm;
      service.labelMap = json.labelMap;
      service.reverseLabelMap = json.reverseLabelMap;
      
      switch (service.algorithm) {
          case 'Naive Bayes':
              service.model = GaussianNB.load(json.modelState);
              break;
          case 'Decision Tree':
              service.model = DecisionTreeClassifier.load(json.modelState);
              break;
          case 'Random Forest':
              service.model = RandomForestClassifier.load(json.modelState);
              break;
      }
      return service;
  }
}

import { kmeans } from 'ml-kmeans';

export class ClusteringService {
    static async performKMeans(vectors: number[][], k: number) {
        if (vectors.length < k) throw new Error("Not enough data for K-Means");
        
        console.log("Running K-Means with K=", k);
        const result = kmeans(vectors, k, { initialization: 'kmeans++' });
        
        // result.clusters: number[] (assignments)
        // result.centroids: { centroid: number[], error: number, size: number }[]
        
        // Calculate Inertia (Sum of squared distances to centroid)
        let inertia = 0;
        const width = vectors[0].length;
        
        vectors.forEach((vec, idx) => {
            const clusterIdx = result.clusters[idx];
            // ml-kmeans returns centroids as { centroid: number[], ... }[] objects
            const centroidObj = result.centroids[clusterIdx];
            // Check if it's the object wrapper or direct array (defensive)
            const centroid = Array.isArray(centroidObj) ? centroidObj : centroidObj.centroid;
            
            let distSq = 0;
            for(let i=0; i<width; i++) {
                distSq += (vec[i] - centroid[i]) ** 2;
            }
            inertia += distSq;
        });

        const silhouette = this.calculateSilhouette(vectors, result.clusters);

        return {
            clusters: result.clusters,
            centroids: result.centroids,
            inertia,
            silhouette
        };
    }

    private static calculateSilhouette(vectors: number[][], labels: number[]) {
        if (vectors.length > 500) {
            return 0; // Skip for very large datasets for performance
        }
        
        const N = vectors.length;
        if (N === 0) return 0;
        
        let totalS = 0;
        
        for (let i = 0; i < N; i++) {
            const ownCluster = labels[i];
            
            // Calc a(i)
            let aSum = 0;
            let aCount = 0;
            
            const otherClusterSums: Record<number, number> = {};
            const otherClusterCounts: Record<number, number> = {};
            
            for (let j = 0; j < N; j++) {
                if (i === j) continue;
                
                // Euclidean Dist Sq
                let dist = 0; 
                for(let d=0; d<vectors[i].length; d++) dist += (vectors[i][d] - vectors[j][d])**2;
                dist = Math.sqrt(dist);

                if (labels[j] === ownCluster) {
                    aSum += dist;
                    aCount++;
                } else {
                    const otherL = labels[j];
                    otherClusterSums[otherL] = (otherClusterSums[otherL] || 0) + dist;
                    otherClusterCounts[otherL] = (otherClusterCounts[otherL] || 0) + 1;
                }
            }
            
            const a = aCount > 0 ? aSum / aCount : 0;
            
            let minB = Infinity;
            for (const cKey in otherClusterSums) {
                const meanDist = otherClusterSums[cKey] / otherClusterCounts[cKey];
                if (meanDist < minB) minB = meanDist;
            }
            if (minB === Infinity) minB = 0;

            const s = (minB - a) / Math.max(a, minB);
            totalS += (isNaN(s) ? 0 : s);
        }
        
        return totalS / N;
    }
}
