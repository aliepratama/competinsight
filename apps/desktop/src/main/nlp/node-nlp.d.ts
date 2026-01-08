declare module 'node-nlp' {
  export class NlpManager {
    constructor(options?: any);
    addDocument(lang: string, utterance: string, intent: string): void;
    train(): Promise<void>;
    process(lang: string, utterance: string): Promise<any>;
  }
}
