import { Injectable } from '@nestjs/common';
import {
  createOpenRouter,
  type OpenRouterProvider,
} from '@openrouter/ai-sdk-provider';
import { embedMany } from 'ai';

@Injectable()
export class AIService {
  private readonly provider: OpenRouterProvider;
  readonly chatModel: string;
  readonly embeddingModel: string;

  constructor() {
    this.chatModel = process.env.AI_CHAT_MODEL ?? 'deepseek/deepseek-chat';
    this.embeddingModel =
      process.env.AI_EMBEDDING_MODEL ?? 'openai/text-embedding-3-small';
    this.provider = createOpenRouter({
      apiKey: process.env.OPENROUTER_API_KEY,
    });
  }

  getChatModel() {
    return this.provider.chat(this.chatModel);
  }

  getEmbeddingModel() {
    return this.provider.textEmbeddingModel(this.embeddingModel);
  }

  async embedTexts(texts: string[]): Promise<number[][]> {
    const { embeddings } = await embedMany({
      model: this.getEmbeddingModel(),
      values: texts,
    });

    return embeddings;
  }
}
