import { PrismaClient } from '@prisma/client';
import { Stemmer, Tokenizer } from 'sastrawijs';
// import { RemoveStopwords } from 'stopword'; 
// Assuming STOPWORDS array is enough as per previous code

const prisma = new PrismaClient();
const stemmer = new Stemmer();
const tokenizer = new Tokenizer();

const STOPWORDS = new Set([
  'dan', 'atau', 'tapi', 'tetapi', 'juga', 'yang', 'dari', 'ke', 'di', 'pada', 
  'untuk', 'ini', 'itu', 'adalah', 'sebagai', 'dengan', 'saya', 'aku', 'kamu',
  'mereka', 'kita', 'kami', 'bisa', 'dapat', 'akan', 'sudah', 'telah'
]);

export interface AnalysisConfig {
  preprocessing: {
    lowercase: boolean;
    removeNonChar: boolean;
    tokenize: boolean;
    removeStopwords: boolean;
    stemming: boolean;
  };
  customStopwords?: string[];
  slangMap?: Record<string, string>;
}

// In-memory config storage (simplification for prototype, ideally use electron-store or DB)
// In-memory config storage
let CUSTOM_STOPWORDS: Set<string> = new Set();
let SLANG_MAP: Record<string, string> = {};
let CONFIG_LOADED = false;

export class AnalysisService {

  private static async ensureConfigLoaded() {
    if (CONFIG_LOADED) return;
    try {
      const setting = await prisma.setting.findFirst();
      if (setting) {
        if (setting.customStopwords) {
           CUSTOM_STOPWORDS = new Set(JSON.parse(setting.customStopwords));
        }
        if (setting.slangMap) {
           SLANG_MAP = JSON.parse(setting.slangMap);
        }
      }
      CONFIG_LOADED = true;
    } catch (e) {
      console.error("Failed to load sentiment config:", e);
    }
  }

  static async preprocess(text: string, config: AnalysisConfig['preprocessing']): Promise<string[]> {
    await this.ensureConfigLoaded();
    
    let current = text;
    if (config.lowercase) current = current.toLowerCase();
    if (config.removeNonChar) current = current.replace(/[^a-z0-9\s]/g, '');

    // Slang normalization (naive simple replacement)
    // For better perf, use regex for whole words, but simple split/join works for now
    if (SLANG_MAP && Object.keys(SLANG_MAP).length > 0) {
       const words = current.split(/\s+/);
       current = words.map(w => SLANG_MAP[w] || w).join(' ');
    }
    
    let tokens: string[] = [];
    if (config.tokenize) {
       tokens = tokenizer.tokenize(current);
    } else {
       tokens = current.split(/\s+/);
    }

    if (config.removeStopwords) {
      tokens = tokens.filter(t => !STOPWORDS.has(t) && !CUSTOM_STOPWORDS.has(t));
    }

    if (config.stemming) {
      tokens = tokens.map(t => stemmer.stem(t));
    }

    return tokens;
  }

  static async createTfIdfVector(docs: string[][]) {
    const termFreqs: Map<string, number>[] = [];
    const docFreqs = new Map<string, number>();
    const vocab = new Set<string>();

    for (const tokens of docs) {
      const tf = new Map<string, number>();
      const uniqueTokens = new Set(tokens);
      for (const t of tokens) {
        tf.set(t, (tf.get(t) || 0) + 1);
        vocab.add(t);
      }
      termFreqs.push(tf);
      for (const t of uniqueTokens) {
        docFreqs.set(t, (docFreqs.get(t) || 0) + 1);
      }
    }

    const vocabArray = Array.from(vocab).sort();
    const N = docs.length;

    const vectors = termFreqs.map(tf => {
      return vocabArray.map(term => {
        const count = tf.get(term) || 0;
        const df = docFreqs.get(term) || 0;
        const idf = Math.log(N / (df + 1));
        return count * idf;
      });
    });

    return { vectors, vocab: vocabArray };
  }

  static async getTopTerms(reviews: any[]) {
      // Preprocess assuming full pipeline for analysis
      const docs = await Promise.all(reviews.map(async r => 
        await this.preprocess(r.comment, { 
          lowercase: true, removeNonChar: true, tokenize: true, removeStopwords: true, stemming: true 
        })
      ));
      
      const { vectors, vocab } = await this.createTfIdfVector(docs);
      
      const scores = vocab.map((term, i) => {
        const score = vectors.reduce((sum, vec) => sum + vec[i], 0);
        return { term, score };
      });
      
      return scores.sort((a, b) => b.score - (a.score as number)).slice(0, 20);
  }

  static async saveTrainingLog(data: any) {
    try {
      return await prisma.trainingLog.create({
        data: {
          algorithm: data.algorithm || 'Neural Network',
          accuracy: data.accuracy,
          splitRatio: data.splitRatio,
          hyperparameters: JSON.stringify(data.hyperparameters || {}),
          optimization: data.optimization || 'None',
          datasetSize: data.datasetSize,
          modelPath: '',
          createdAt: new Date()
        }
      });
    } catch (e) {
      console.error("Failed to save log", e);
      throw e;
    }
  }
  
  static async getHistory() {
    return await prisma.trainingLog.findMany({
      orderBy: { createdAt: 'desc' },
      take: 20
    });
  }

  static async prepareData(reviews: any[], config: AnalysisConfig['preprocessing']) {
     const docs = await Promise.all(reviews.map(async r => 
        await this.preprocess(r.comment, config)
     ));
     const { vectors, vocab } = await this.createTfIdfVector(docs);
     
     return reviews.map((r, i) => ({
       features: vectors[i],
       label: r.sentiment,
       original: r.comment
     }));
  }

  // Config Management
  static async setCustomConfig(stopwords: string[], slang: Record<string, string>) {
     // Update Cache
     CUSTOM_STOPWORDS = new Set(stopwords);
     SLANG_MAP = slang;
     CONFIG_LOADED = true;

     // Update DB
     try {
       const setting = await prisma.setting.findFirst();
       const data = {
          customStopwords: JSON.stringify(stopwords),
          slangMap: JSON.stringify(slang)
       };

       if (setting) {
          await prisma.setting.update({ where: { id: setting.id }, data });
       } else {
          // Create new with default API key if missing (though getKey handles it usually)
          // For safety, just create
           await prisma.setting.create({
             data: {
               apiKey: 'init-key-' + Date.now(),
               ...data
             }
           });
       }
     } catch (e) {
        console.error("Failed to persist config to DB:", e);
        throw e;
     }

     console.log("Updated config:", { stopwords: stopwords.length, slang: Object.keys(slang).length });
  }

  static async getCustomConfig() {
     await this.ensureConfigLoaded();
     return {
        stopwords: Array.from(CUSTOM_STOPWORDS),
        slang: SLANG_MAP
     };
  }

  static async getWordCloudData(reviews: any[]) {
     await this.ensureConfigLoaded();

     const result: Record<string, {text: string, value: number}[]> = {
        'Positif': [],
        'Negatif': [],
        'Netral': []
     };

     // Group reviews by sentiment
     const grouped: Record<string, string[]> = {
        'Positif': [],
        'Negatif': [],
        'Netral': []
     };

     reviews.forEach(r => {
        if (r.sentiment && grouped[r.sentiment]) {
           grouped[r.sentiment].push(r.comment);
        }
     });

     // Process each group
     for (const [sentiment, texts] of Object.entries(grouped)) {
        const termCounts: Record<string, number> = {};
        
        for (const text of texts) {
           const tokens = await this.preprocess(text, { 
              lowercase: true, removeNonChar: true, tokenize: true, removeStopwords: true, stemming: false 
              // Stemming usually bad for wordcloud readability, keeping full words is better
           });
           
           tokens.forEach(t => {
              if (t.length > 2) { // Filter very short words
                 termCounts[t] = (termCounts[t] || 0) + 1;
              }
           });
        }

        // Convert to array and sort
        const words = Object.entries(termCounts)
           .map(([text, value]) => ({ text, value }))
           .sort((a, b) => b.value - a.value)
           .slice(0, 100); // Top 100 words

        result[sentiment] = words;
     }

     return result;
  }
}
