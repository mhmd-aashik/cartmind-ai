import { Module } from '@nestjs/common';
import { AIModule } from './ai/ai.module.js';
import { CartModule } from './cart/cart.module.js';
import { DatabaseModule } from './database/database.module.js';
import { HealthModule } from './health/health.module.js';
import { ProductsModule } from './products/products.module.js';
import { ShoppingAgentModule } from './shopping-agent/shopping-agent.module.js';

@Module({
  imports: [
    AIModule,
    CartModule,
    DatabaseModule,
    HealthModule,
    ProductsModule,
    ShoppingAgentModule,
  ],
})
export class AppModule {}
