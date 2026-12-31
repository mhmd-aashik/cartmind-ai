import { NestFactory } from '@nestjs/core';
import { eq, isNull } from 'drizzle-orm';
import { AIService } from '../ai/ai.service.js';
import { AppModule } from '../app.module.js';
import { DATABASE, type Database } from './database.module.js';
import { EMBEDDING_DIMENSIONS, products } from './schema.js';

const BATCH_SIZE = 20;

async function embedProducts(): Promise<void> {
  const app = await NestFactory.createApplicationContext(AppModule, {
    logger: ['error', 'warn'],
  });

  try {
    const db = app.get<Database>(DATABASE);
    const ai = app.get(AIService);
    const pending = await db
      .select({
        id: products.id,
        name: products.name,
        description: products.description,
        category: products.category,
      })
      .from(products)
      .where(isNull(products.embedding));

    if (pending.length === 0) {
      console.log('All products already have embeddings.');
      return;
    }

    for (let offset = 0; offset < pending.length; offset += BATCH_SIZE) {
      const batch = pending.slice(offset, offset + BATCH_SIZE);
      const embeddings = await ai.embedTexts(
        batch.map(
          (product) =>
            `${product.name}\n${product.description}\nCategory: ${product.category}`,
        ),
      );

      if (
        embeddings.some(
          (embedding) => embedding.length !== EMBEDDING_DIMENSIONS,
        )
      ) {
        throw new Error(
          `Expected embeddings with ${EMBEDDING_DIMENSIONS} dimensions.`,
        );
      }

      for (let index = 0; index < batch.length; index += 1) {
        await db
          .update(products)
          .set({ embedding: embeddings[index] })
          .where(eq(products.id, batch[index].id));
      }

      console.log(
        `Embedded ${Math.min(offset + BATCH_SIZE, pending.length)}/${pending.length} products.`,
      );
    }
  } finally {
    await app.close();
  }
}

await embedProducts();
