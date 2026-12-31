import { randomUUID } from 'node:crypto';
import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { and, asc, eq, sql } from 'drizzle-orm';
import { DATABASE, type Database } from '../database/database.module.js';
import { cartItems, carts, products } from '../database/schema.js';

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export interface CartItemResponse {
  id: string;
  productId: string;
  name: string;
  price: string;
  quantity: number;
  stock: number;
  unit: string;
  lineTotal: string;
}

export interface CartResponse {
  id: string;
  sessionId: string;
  items: CartItemResponse[];
  total: string;
  createdAt: Date;
  updatedAt: Date;
}

@Injectable()
export class CartService {
  constructor(@Inject(DATABASE) private readonly db: Database) {}

  async createCart(sessionId: string = randomUUID()): Promise<CartResponse> {
    this.assertUuid(sessionId, 'sessionId');

    const [existing] = await this.db
      .select({ id: carts.id })
      .from(carts)
      .where(eq(carts.sessionId, sessionId))
      .limit(1);

    if (existing) {
      throw new ConflictException('A cart already exists for this session.');
    }

    const [cart] = await this.db
      .insert(carts)
      .values({ sessionId })
      .returning({ id: carts.id });

    return this.getCart(cart.id);
  }

  async getOrCreateCartBySession(sessionId: string): Promise<CartResponse> {
    this.assertUuid(sessionId, 'sessionId');

    const [existing] = await this.db
      .select({ id: carts.id })
      .from(carts)
      .where(eq(carts.sessionId, sessionId))
      .limit(1);

    if (existing) {
      return this.getCart(existing.id);
    }

    try {
      return await this.createCart(sessionId);
    } catch (error) {
      if (error instanceof ConflictException) {
        const [cart] = await this.db
          .select({ id: carts.id })
          .from(carts)
          .where(eq(carts.sessionId, sessionId))
          .limit(1);

        if (cart) {
          return this.getCart(cart.id);
        }
      }

      throw error;
    }
  }

  async getCart(cartId: string): Promise<CartResponse> {
    this.assertUuid(cartId, 'cartId');

    const cart = await this.findCartOrThrow(cartId);
    const items = await this.db
      .select({
        id: cartItems.id,
        productId: products.id,
        name: products.name,
        price: products.price,
        quantity: cartItems.quantity,
        stock: products.stock,
        unit: products.unit,
        lineTotal: sql<string>`(${products.price} * ${cartItems.quantity})::numeric(12, 2)`,
      })
      .from(cartItems)
      .innerJoin(products, eq(cartItems.productId, products.id))
      .where(eq(cartItems.cartId, cartId))
      .orderBy(asc(products.name));

    const total = await this.sumCartItems(cartId);

    return {
      id: cart.id,
      sessionId: cart.sessionId,
      items,
      total,
      createdAt: cart.createdAt,
      updatedAt: cart.updatedAt,
    };
  }

  async addItem(
    cartId: string,
    productId: string,
    quantity: number,
  ): Promise<CartResponse> {
    this.assertUuid(cartId, 'cartId');
    this.assertUuid(productId, 'productId');
    this.assertQuantity(quantity);

    await this.db.transaction(async (tx) => {
      const [cart] = await tx
        .select({ id: carts.id })
        .from(carts)
        .where(eq(carts.id, cartId))
        .limit(1)
        .for('update');

      if (!cart) {
        throw new NotFoundException('Cart not found.');
      }

      const [product] = await tx
        .select({
          id: products.id,
          stock: products.stock,
          unit: products.unit,
        })
        .from(products)
        .where(eq(products.id, productId))
        .limit(1);

      if (!product) {
        throw new NotFoundException('Product not found.');
      }

      const [existingItem] = await tx
        .select({ id: cartItems.id, quantity: cartItems.quantity })
        .from(cartItems)
        .where(
          and(
            eq(cartItems.cartId, cartId),
            eq(cartItems.productId, productId),
          ),
        )
        .limit(1);

      const nextQuantity = (existingItem?.quantity ?? 0) + quantity;

      if (nextQuantity > product.stock) {
        throw new BadRequestException(
          `Only ${product.stock} ${product.unit} available in stock.`,
        );
      }

      if (existingItem) {
        await tx
          .update(cartItems)
          .set({ quantity: nextQuantity })
          .where(eq(cartItems.id, existingItem.id));
      } else {
        await tx.insert(cartItems).values({
          cartId,
          productId,
          quantity,
        });
      }
    });

    return this.getCart(cartId);
  }

  async updateQuantity(
    cartId: string,
    productId: string,
    quantity: number,
  ): Promise<CartResponse> {
    this.assertUuid(cartId, 'cartId');
    this.assertUuid(productId, 'productId');
    this.assertQuantity(quantity);

    await this.db.transaction(async (tx) => {
      const [cart] = await tx
        .select({ id: carts.id })
        .from(carts)
        .where(eq(carts.id, cartId))
        .limit(1)
        .for('update');

      if (!cart) {
        throw new NotFoundException('Cart not found.');
      }

      const [product] = await tx
        .select({
          id: products.id,
          stock: products.stock,
          unit: products.unit,
        })
        .from(products)
        .where(eq(products.id, productId))
        .limit(1);

      if (!product) {
        throw new NotFoundException('Product not found.');
      }

      const [item] = await tx
        .select({ id: cartItems.id })
        .from(cartItems)
        .where(
          and(
            eq(cartItems.cartId, cartId),
            eq(cartItems.productId, productId),
          ),
        )
        .limit(1);

      if (!item) {
        throw new NotFoundException('Cart item not found.');
      }

      if (quantity > product.stock) {
        throw new BadRequestException(
          `Only ${product.stock} ${product.unit} available in stock.`,
        );
      }

      await tx
        .update(cartItems)
        .set({ quantity })
        .where(eq(cartItems.id, item.id));
    });

    return this.getCart(cartId);
  }

  async removeItem(
    cartId: string,
    productId: string,
  ): Promise<CartResponse> {
    this.assertUuid(cartId, 'cartId');
    this.assertUuid(productId, 'productId');

    await this.db.transaction(async (tx) => {
      const [cart] = await tx
        .select({ id: carts.id })
        .from(carts)
        .where(eq(carts.id, cartId))
        .limit(1)
        .for('update');

      if (!cart) {
        throw new NotFoundException('Cart not found.');
      }

      const deleted = await tx
        .delete(cartItems)
        .where(
          and(
            eq(cartItems.cartId, cartId),
            eq(cartItems.productId, productId),
          ),
        )
        .returning({ id: cartItems.id });

      if (deleted.length === 0) {
        throw new NotFoundException('Cart item not found.');
      }
    });

    return this.getCart(cartId);
  }

  async clearCart(cartId: string): Promise<CartResponse> {
    this.assertUuid(cartId, 'cartId');

    await this.db.transaction(async (tx) => {
      const [cart] = await tx
        .select({ id: carts.id })
        .from(carts)
        .where(eq(carts.id, cartId))
        .limit(1)
        .for('update');

      if (!cart) {
        throw new NotFoundException('Cart not found.');
      }

      await tx.delete(cartItems).where(eq(cartItems.cartId, cartId));
    });

    return this.getCart(cartId);
  }

  async calculateTotal(cartId: string): Promise<string> {
    this.assertUuid(cartId, 'cartId');
    await this.findCartOrThrow(cartId);

    return this.sumCartItems(cartId);
  }

  private async findCartOrThrow(cartId: string) {
    const [cart] = await this.db
      .select()
      .from(carts)
      .where(eq(carts.id, cartId))
      .limit(1);

    if (!cart) {
      throw new NotFoundException('Cart not found.');
    }

    return cart;
  }

  private async sumCartItems(cartId: string): Promise<string> {
    const [result] = await this.db
      .select({
        total: sql<string>`coalesce(sum(${products.price} * ${cartItems.quantity}), 0)::numeric(12, 2)`,
      })
      .from(cartItems)
      .innerJoin(products, eq(cartItems.productId, products.id))
      .where(eq(cartItems.cartId, cartId));

    return result?.total ?? '0.00';
  }

  private assertUuid(value: string, field: string): void {
    if (!UUID_PATTERN.test(value)) {
      throw new BadRequestException(`${field} must be a valid UUID.`);
    }
  }

  private assertQuantity(quantity: number): void {
    if (!Number.isInteger(quantity) || quantity < 1) {
      throw new BadRequestException('Quantity must be a positive integer.');
    }
  }
}
