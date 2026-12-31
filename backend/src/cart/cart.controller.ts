import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
} from '@nestjs/common';
import { CartService, type CartResponse } from './cart.service.js';

@Controller('cart')
export class CartController {
  constructor(private readonly cartService: CartService) {}

  @Post()
  createCart(
    @Body() body: Record<string, unknown> | undefined,
  ): Promise<CartResponse> {
    const sessionId = body?.sessionId;

    if (sessionId !== undefined && typeof sessionId !== 'string') {
      throw new BadRequestException('sessionId must be a string.');
    }

    return this.cartService.createCart(sessionId);
  }

  @Get(':cartId')
  getCart(@Param('cartId') cartId: string): Promise<CartResponse> {
    return this.cartService.getCart(cartId);
  }

  @Post(':cartId/items')
  addItem(
    @Param('cartId') cartId: string,
    @Body() body: Record<string, unknown> | undefined,
  ): Promise<CartResponse> {
    const { productId, quantity } = this.validateItemBody(body);

    return this.cartService.addItem(cartId, productId, quantity);
  }

  @Patch(':cartId/items/:productId')
  updateQuantity(
    @Param('cartId') cartId: string,
    @Param('productId') productId: string,
    @Body() body: Record<string, unknown> | undefined,
  ): Promise<CartResponse> {
    const { quantity } = body ?? {};

    if (
      typeof quantity !== 'number' ||
      !Number.isInteger(quantity) ||
      quantity < 1
    ) {
      throw new BadRequestException('Quantity must be a positive integer.');
    }

    return this.cartService.updateQuantity(cartId, productId, quantity);
  }

  @Delete(':cartId/items/:productId')
  removeItem(
    @Param('cartId') cartId: string,
    @Param('productId') productId: string,
  ): Promise<CartResponse> {
    return this.cartService.removeItem(cartId, productId);
  }

  @Delete(':cartId/items')
  clearCart(@Param('cartId') cartId: string): Promise<CartResponse> {
    return this.cartService.clearCart(cartId);
  }

  private validateItemBody(body: Record<string, unknown> | undefined): {
    productId: string;
    quantity: number;
  } {
    const { productId, quantity } = body ?? {};

    if (typeof productId !== 'string' || !productId.trim()) {
      throw new BadRequestException('productId is required.');
    }

    if (
      typeof quantity !== 'number' ||
      !Number.isInteger(quantity) ||
      quantity < 1
    ) {
      throw new BadRequestException('Quantity must be a positive integer.');
    }

    return { productId: productId.trim(), quantity };
  }
}
