import { Module } from '@nestjs/common';
import { AIModule } from './ai/ai.module.js';
import { DatabaseModule } from './database/database.module.js';
import { HealthModule } from './health/health.module.js';
import { ProductsModule } from './products/products.module.js';

@Module({
  imports: [AIModule, DatabaseModule, HealthModule, ProductsModule],
})
export class AppModule {}
