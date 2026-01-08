import { NlpManager } from 'node-nlp';

export class SentimentManager {
  private manager: any;
  private isTrained: boolean = false;

  constructor() {
    this.manager = new NlpManager({ languages: ['id'], forceNER: false });
  }

  async train() {
    if (this.isTrained) return;

    // Positive Corpus
    this.manager.addDocument('id', 'barang bagus', 'positive');
    this.manager.addDocument('id', 'sangat puas', 'positive');
    this.manager.addDocument('id', 'mantap jiwa', 'positive');
    this.manager.addDocument('id', 'pengiriman cepat', 'positive');
    this.manager.addDocument('id', 'produk original', 'positive');
    this.manager.addDocument('id', 'kualitas oke', 'positive');
    this.manager.addDocument('id', 'berfungsi dengan baik', 'positive');
    this.manager.addDocument('id', 'sesuai deskripsi', 'positive');
    this.manager.addDocument('id', 'harga terjangkau', 'positive');
    this.manager.addDocument('id', 'recomended seller', 'positive');
    this.manager.addDocument('id', 'packing rapi', 'positive');
    this.manager.addDocument('id', 'barang sampai dengan selamat', 'positive');
    this.manager.addDocument('id', 'suka banget', 'positive');

    // Negative Corpus
    this.manager.addDocument('id', 'barang rusak', 'negative');
    this.manager.addDocument('id', 'sangat kecewa', 'negative');
    this.manager.addDocument('id', 'pengiriman lama', 'negative');
    this.manager.addDocument('id', 'penjual tidak ramah', 'negative');
    this.manager.addDocument('id', 'barang palsu', 'negative');
    this.manager.addDocument('id', 'kw', 'negative');
    this.manager.addDocument('id', 'tidak sesuai gambar', 'negative');
    this.manager.addDocument('id', 'kualitas jelek', 'negative');
    this.manager.addDocument('id', 'bahan tipis', 'negative');
    this.manager.addDocument('id', 'tidak berfungsi', 'negative');
    this.manager.addDocument('id', 'menyesal beli', 'negative');
    this.manager.addDocument('id', 'kapok belanja disini', 'negative');
    this.manager.addDocument('id', 'rusak saat diterima', 'negative');

    // Neutral Corpus (Optional, usually default if score is low)
    this.manager.addDocument('id', 'biasa saja', 'neutral');
    this.manager.addDocument('id', 'standar', 'neutral');
    this.manager.addDocument('id', 'lumayan', 'neutral');
    this.manager.addDocument('id', 'cukup', 'neutral');

    await this.manager.train();
    this.isTrained = true;
    console.log('[NLP] Model trained successfully');
  }

  async process(text: string): Promise<{ sentiment: string; score: number }> {
    if (!this.isTrained) {
      await this.train();
    }

    const response = await this.manager.process('id', text);
    
    // NlpManager returns intent (positive/negative/neutral) and score
    // response.classifications (array of intents with scores)
    // response.sentiment (sentiment analysis score using AFINN/etc if enabled)
    
    // Using Intent Classification approach for "aspect based" feeling
    const topIntent = response.intent;
    const score = response.score; // Confidence 0-1

    let sentiment = 'Netral';
    if (topIntent === 'positive') sentiment = 'Positif';
    if (topIntent === 'negative') sentiment = 'Negatif';
    
    // Fallback logic if confidence is low
    if (score < 0.5) sentiment = 'Netral';

    return {
      sentiment,
      score: score * 100 // Convert to 0-100 scale
    };
  }
}

export const sentimentManager = new SentimentManager();
