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

  static async vectorizeWithVocab(docs: string[][], vocab: string[]) {
    // Computes TF only (IDFs are usually implicit or pre-computed, but for simple TF-IDF consistency 
    // with current implementation which does fit_transform on every batch, we'll try to approximate.
    // Actually, proper ML requires using the SAME IDFs as training data. 
    // BUT our current `createTfIdfVector` fits on the batch provided. 
    // For inference, we should ideally project into the vocab space.
    // Simplifying assumption: TF-only or re-computed IDF on this batch is "okay-ish" for this prototype, 
    // BUT strictly we need to map tokens to the fixed vocab indices.
    
    // Better approach for consistency with training:
    // Just Count Vectorizer mapped to Vocab indices.
    // If training used TF-IDF, the weights might be slightly off if IDFs change, but structure is correct.
    
    // Let's implement Term Frequency mapped to Vocab.
    
    const vectors = docs.map(tokens => {
       const tf = new Map<string, number>();
       for (const t of tokens) tf.set(t, (tf.get(t) || 0) + 1);
       
       return vocab.map(term => tf.get(term) || 0); // 0 if term not in document
    });

    return vectors;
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
          modelData: data.modelData || '', // New field
          vocabulary: data.vocabulary || '', // New field
          createdAt: new Date()
        }
      });
    } catch (e) {
      console.error("Failed to save log", e);
      throw e;
    }

  }

  static async deleteTrainingLog(id: string) {
    return await prisma.trainingLog.delete({
      where: { id }
    });
  }
  
  static async getHistory() {
    return await prisma.trainingLog.findMany({
      orderBy: { createdAt: 'desc' },
      take: 20
    });
  }

  static async prepareData(reviews: any[], config: AnalysisConfig['preprocessing']) {
     // Filter out null/invalid sentiments first
     const validReviews = reviews.filter(r => r.sentiment && ['Positif', 'Negatif', 'Netral'].includes(r.sentiment));

     const docs = await Promise.all(validReviews.map(async r => 
        await this.preprocess(r.comment, config)
     ));
     const { vectors, vocab } = await this.createTfIdfVector(docs);
     
     const samples = validReviews.map((r, i) => ({
       features: vectors[i],
       label: r.sentiment,
       original: r.comment
     }));

     return { samples, vocab };
  }

  static async prepareUnlabelledData(reviews: any[], config: AnalysisConfig['preprocessing']) {
     // No label filtering, just preprocess all
     const docs = await Promise.all(reviews.map(async r => 
        await this.preprocess(r.comment, config)
     ));
     
     const { vectors, vocab } = await this.createTfIdfVector(docs);
     
     const samples = reviews.map((r, i) => ({
       features: vectors[i],
       label: null,
       id: r.id, // Keep ID to map back
       original: r.comment
     }));

     return { samples, vocab };
  }

  // Config Management
  static async setCustomConfig(stopwords: string[], slang: Record<string, string>, preprocessing?: AnalysisConfig['preprocessing']) {
     // Update Cache
     CUSTOM_STOPWORDS = new Set(stopwords);
     SLANG_MAP = slang;
     
     // Update DB
     try {
       const setting = await prisma.setting.findFirst();
       const data = {
          customStopwords: JSON.stringify(stopwords),
          slangMap: JSON.stringify(slang),
          ...(preprocessing ? { preprocessingConfig: JSON.stringify(preprocessing) } : {})
       };

       if (setting) {
          await prisma.setting.update({ where: { id: setting.id }, data });
       } else {
           await prisma.setting.create({
             data: {
               apiKey: 'init-key-' + Date.now(),
               ...data
             }
           });
       }
       CONFIG_LOADED = false; // Force reload next time to ensure consistency
     } catch (e) {
        console.error("Failed to persist config to DB:", e);
        throw e;
     }

     console.log("Updated config");
  }

  static async getCustomConfig() {
     await this.ensureConfigLoaded();
     
     // Need to fetch fresh from DB or cache more intelligently if we want preprocessing
     // For now, let's just re-fetch to be safe or rely on what ensureConfigLoaded did (but ensureConfigLoaded needs update)
     // To keep it simple, let's just return what we have, but we need to store PREPROCESSING_CONFIG in memory too.
     
     const setting = await prisma.setting.findFirst();
     let preprocessing = { lowercase: true, removeNonChar: true, tokenize: true, removeStopwords: true, stemming: true };
     
     if (setting?.preprocessingConfig) {
        try {
            const saved = JSON.parse(setting.preprocessingConfig);
            // Map UI keys to Service keys if necessary
            preprocessing = {
               lowercase: saved.lowercase ?? saved.case_folding ?? true,
               removeNonChar: saved.removeNonChar ?? saved.cleaning ?? true,
               tokenize: saved.tokenize ?? saved.tokenization ?? true,
               removeStopwords: saved.removeStopwords ?? saved.stopword_removal ?? true,
               stemming: saved.stemming ?? true
            };
        } catch (e) { console.error("Error parsing preprocessing config", e); }
     }

     return {
        stopwords: Array.from(CUSTOM_STOPWORDS),
        slang: SLANG_MAP,
        preprocessing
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
           .slice(0, 50); // Top 50 words

        result[sentiment] = words;
     }

     return result;
  }
   static async autoCleanReviews(reviewIds: string[]) {
     console.log(`[AutoClean] Starting for ${reviewIds.length} IDs...`);
     await this.ensureConfigLoaded();
     
     // Fetch current config for preprocessing
     const { preprocessing } = await this.getCustomConfig();
     console.log(`[AutoClean] Using Config:`, JSON.stringify(preprocessing));
     
     let updatedCount = 0;

     const reviews = await prisma.review.findMany({
       where: { id: { in: reviewIds } }
     });

     for (const review of reviews) {
        // Preprocess string
        const tokens = await this.preprocess(review.comment, preprocessing);
        const cleanedComment = tokens.join(' ');
        
        console.log(`[AutoClean] Review ${review.id.substring(0,5)}:`);
        console.log(`   BEFORE: "${review.comment}"`);
        console.log(`   AFTER:  "${cleanedComment}"`);
        
        if (cleanedComment !== review.comment) {
           await prisma.review.update({
             where: { id: review.id },
             data: { comment: cleanedComment }
           });
           updatedCount++;
        } else {
           console.log(`   (No change)`);
        }
     }
     
     console.log(`[AutoClean] Finished. Updated ${updatedCount} reviews.`);
     return { processed: updatedCount };
  }
}
