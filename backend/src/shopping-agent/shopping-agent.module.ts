import { Module } from '@nestjs/common';
import { AIModule } from '../ai/ai.module.js';
import { CartModule } from '../cart/cart.module.js';
import { ProductsModule } from '../products/products.module.js';
import { ShoppingAgentController } from './shopping-agent.controller.js';
import { ShoppingAgentService } from './shopping-agent.service.js';

@Module({
  imports: [AIModule, CartModule, ProductsModule],
  controllers: [ShoppingAgentController],
  providers: [ShoppingAgentService],
})
export class ShoppingAgentModule {}
