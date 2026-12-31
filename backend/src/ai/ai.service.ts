import { Injectable, Logger } from '@nestjs/common';
import {
  createOpenRouter,
  type OpenRouterProvider,
} from '@openrouter/ai-sdk-provider';
import { embedMany } from 'ai';

const DEFAULT_CHAT_MODEL = 'deepseek/deepseek-v4.1-flash-1214';
const DEFAULT_EMBEDDING_MODEL = 'openai/text-embedding-3-small';

@Injectable()
export class AIService {
  private readonly logger = new Logger(AIService.name);
  private readonly provider: OpenRouterProvider;
  readonly chatModel: string;
  readonly embeddingModel: string;
  readonly apiKeyLoaded: boolean;

  constructor() {
    const apiKey = process.env.OPENROUTER_API_KEY;
    this.apiKeyLoaded = Boolean(apiKey);
    this.chatModel = process.env.AI_CHAT_MODEL ?? DEFAULT_CHAT_MODEL;
    this.embeddingModel =
      process.env.AI_EMBEDDING_MODEL ?? DEFAULT_EMBEDDING_MODEL;

    this.logger.log(
      `OpenRouter config: apiKeyLoaded=${this.apiKeyLoaded}, chatModel=${this.chatModel}, embeddingModel=${this.embeddingModel}`,
    );

    if (!this.apiKeyLoaded) {
      this.logger.warn(
        'OPENROUTER_API_KEY is not set. AI provider requests will fail.',
      );
    }

    this.provider = createOpenRouter({
      apiKey,
      compatibility: 'strict',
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
