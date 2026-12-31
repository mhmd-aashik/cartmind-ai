import { Inject, Injectable } from '@nestjs/common';
import { asc } from 'drizzle-orm';
import { DATABASE, type Database } from '../database/database.module.js';
import { products, type Product } from '../database/schema.js';

@Injectable()
export class ProductsService {
  constructor(@Inject(DATABASE) private readonly db: Database) {}

  findAll(): Promise<Product[]> {
    return this.db.select().from(products).orderBy(asc(products.name));
  }
}
