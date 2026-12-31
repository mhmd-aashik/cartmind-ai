import { Inject, Injectable } from '@nestjs/common';
import {
  and,
  asc,
  cosineDistance,
  desc,
  gt,
  isNotNull,
  sql,
} from 'drizzle-orm';
import { AIService } from '../ai/ai.service.js';
import { DATABASE, type Database } from '../database/database.module.js';
import { products, type Product } from '../database/schema.js';

export type CatalogProduct = Omit<Product, 'embedding'>;

export interface ProductSearchResult {
  id: string;
  name: string;
  price: string;
  stock: number;
  unit: string;
  similarity: number;
}

@Injectable()
export class ProductsService {
  constructor(
    @Inject(DATABASE) private readonly db: Database,
    private readonly aiService: AIService,
  ) {}

  findAll(): Promise<CatalogProduct[]> {
    return this.db
      .select({
        id: products.id,
        name: products.name,
        description: products.description,
        category: products.category,
        price: products.price,
        stock: products.stock,
        unit: products.unit,
        imageUrl: products.imageUrl,
        createdAt: products.createdAt,
        updatedAt: products.updatedAt,
      })
      .from(products)
      .orderBy(asc(products.name));
  }

  async searchProducts(
    query: string,
    limit = 5,
  ): Promise<ProductSearchResult[]> {
    const [queryEmbedding] = await this.aiService.embedTexts([query]);
    const similarity = sql<number>`1 - (${cosineDistance(products.embedding, queryEmbedding)})`;

    return this.db
      .select({
        id: products.id,
        name: products.name,
        price: products.price,
        stock: products.stock,
        unit: products.unit,
        similarity,
      })
      .from(products)
      .where(and(isNotNull(products.embedding), gt(products.stock, 0)))
      .orderBy(desc(similarity))
      .limit(limit);
  }
}
