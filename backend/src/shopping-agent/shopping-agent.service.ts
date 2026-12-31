import { randomUUID } from 'node:crypto';
import {
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import {
  createUIMessageStream,
  generateText,
  stepCountIs,
  streamText,
  toUIMessageStream,
  tool,
  type UIMessage,
  type UIMessageChunk,
} from 'ai';
import { z } from 'zod';
import { AIService } from '../ai/ai.service.js';
import { CartService, type CartResponse } from '../cart/cart.service.js';
import { ProductsService } from '../products/products.service.js';

const MAX_STEPS = 15;
const STREAM_ERROR_MESSAGE =
  'The AI assistant is temporarily unavailable. Please try again later.';
const STREAM_TIMEOUT = {
  totalMs: 120_000,
  firstChunkMs: 30_000,
  stepMs: 60_000,
  toolMs: 20_000,
};

interface CartStreamData {
  cartId: string;
  sessionId: string;
  cart: CartResponse;
}

type AgentUIMessage = UIMessage<unknown, { cart: CartStreamData }>;

const SYSTEM_PROMPT = `You are CartMind AI, a grocery shopping assistant. Help the user plan meals and populate their shopping cart.

When the user asks to cook a dish:
1. Identify the ingredients needed.
2. Calculate realistic quantities for the requested number of servings.
3. Search the real catalog with searchProducts before adding any product.
4. Only use product IDs returned by searchProducts. Never invent product IDs, prices, stock quantities, or availability.
5. Add products to the cart with addToCart. Use getCart to inspect the current cart, and updateCartItem or removeFromCart when the user asks for changes.
6. Respect any budget and dietary preferences the user states. Check the cart total and verify it fits the budget.
7. Report any missing ingredients or unavailable products clearly, and suggest alternatives only from search results.
8. Do not claim an item was added, updated, or removed unless the tool call succeeded.

Keep the final response concise: summarize what is in the cart, the total, and anything missing or unavailable.`;

export interface AgentChatResponse {
  response: string;
  cart: CartResponse;
}

export interface AgentStreamResponse {
  stream: ReadableStream<UIMessageChunk>;
  cart: CartResponse;
}

@Injectable()
export class ShoppingAgentService {
  private readonly logger = new Logger(ShoppingAgentService.name);

  constructor(
    private readonly aiService: AIService,
    private readonly productsService: ProductsService,
    private readonly cartService: CartService,
  ) {}

  async chat(message: string, sessionId?: string): Promise<AgentChatResponse> {
    const currentSessionId = sessionId ?? randomUUID();
    const cart = await this.cartService.getOrCreateCartBySession(
      currentSessionId,
    );
    const tools = this.createTools(cart.id);

    let response: string;

    try {
      const result = await generateText({
        model: this.aiService.getChatModel(),
        system: SYSTEM_PROMPT,
        prompt: message,
        tools,
        stopWhen: stepCountIs(MAX_STEPS),
      });

      response = result.text;
    } catch (error) {
      this.logger.error(
        'AI provider request failed',
        error instanceof Error ? error.stack : String(error),
      );
      throw new ServiceUnavailableException(STREAM_ERROR_MESSAGE);
    }

    const updatedCart = await this.cartService.getCart(cart.id);

    return {
      response,
      cart: updatedCart,
    };
  }

  async streamChat(
    message: string,
    sessionId?: string,
    abortSignal?: AbortSignal,
  ): Promise<AgentStreamResponse> {
    const currentSessionId = sessionId ?? randomUUID();
    const cart = await this.cartService.getOrCreateCartBySession(
      currentSessionId,
    );
    const tools = this.createTools(cart.id);

    const result = streamText({
      model: this.aiService.getChatModel(),
      system: SYSTEM_PROMPT,
      prompt: message,
      tools,
      stopWhen: stepCountIs(MAX_STEPS),
      abortSignal,
      timeout: STREAM_TIMEOUT,
    });

    const stream = createUIMessageStream<AgentUIMessage>({
      execute: async ({ writer }) => {
        writer.write({
          type: 'data-cart',
          id: 'cart-initial',
          data: { cartId: cart.id, sessionId: cart.sessionId, cart },
          transient: true,
        });

        writer.merge(
          toUIMessageStream<typeof tools, AgentUIMessage>({
            stream: result.stream,
            tools,
            sendReasoning: false,
            onError: (error) => this.handleStreamError(error),
          }),
        );

        try {
          await result.text;
        } catch {
          // Stream errors are already emitted as UI message error chunks.
        }

        if (!abortSignal?.aborted) {
          try {
            const updatedCart = await this.cartService.getCart(cart.id);

            writer.write({
              type: 'data-cart',
              id: 'cart-final',
              data: {
                cartId: updatedCart.id,
                sessionId: updatedCart.sessionId,
                cart: updatedCart,
              },
              transient: true,
            });
          } catch (error) {
            this.logger.error(
              'Failed to load final cart for stream',
              error instanceof Error ? error.stack : String(error),
            );
          }
        }
      },
      onError: (error) => this.handleStreamError(error),
    });

    return { stream, cart };
  }

  private handleStreamError(error: unknown): string {
    this.logger.error(
      'AI provider stream failed',
      error instanceof Error ? error.stack : String(error),
    );

    return STREAM_ERROR_MESSAGE;
  }

  private createTools(cartId: string) {
    return {
      searchProducts: tool({
        description:
          'Search the grocery catalog for real products by ingredient, dish, or food name. Always search before adding a product.',
        inputSchema: z.object({
          query: z
            .string()
            .min(1)
            .describe('Food, dish, or ingredient search query'),
          limit: z
            .number()
            .int()
            .min(1)
            .max(10)
            .optional()
            .describe('Maximum number of matching products to return'),
        }),
        execute: async ({ query, limit }) => {
          try {
            const results = await this.productsService.searchProducts(
              query,
              limit ?? 5,
            );

            if (results.length === 0) {
              return {
                products: [],
                message: 'No matching products found in the catalog.',
              };
            }

            return { products: results };
          } catch (error) {
            return {
              products: [],
              error: this.getErrorMessage(error, 'Product search failed.'),
            };
          }
        },
      }),
      getCart: tool({
        description:
          'Get the current session cart with its items, quantities, database prices, and total.',
        inputSchema: z.object({}),
        execute: async () => {
          try {
            return { cart: await this.cartService.getCart(cartId) };
          } catch (error) {
            return {
              error: this.getErrorMessage(error, 'Unable to load the cart.'),
            };
          }
        },
      }),
      addToCart: tool({
        description:
          'Add a real product ID from searchProducts to the current cart, or increase its quantity if it is already in the cart.',
        inputSchema: z.object({
          productId: z
            .uuid()
            .describe('Product ID returned by searchProducts'),
          quantity: z.number().int().min(1).describe('Quantity to add'),
        }),
        execute: async ({ productId, quantity }) => {
          try {
            const cart = await this.cartService.addItem(
              cartId,
              productId,
              quantity,
            );

            return { success: true, cart };
          } catch (error) {
            return {
              success: false,
              error: this.getErrorMessage(error, 'Unable to add item to cart.'),
            };
          }
        },
      }),
      updateCartItem: tool({
        description:
          'Set the quantity of a product already in the current cart using its product ID.',
        inputSchema: z.object({
          productId: z.uuid().describe('Product ID in the current cart'),
          quantity: z
            .number()
            .int()
            .min(1)
            .describe('New quantity for the cart item'),
        }),
        execute: async ({ productId, quantity }) => {
          try {
            const cart = await this.cartService.updateQuantity(
              cartId,
              productId,
              quantity,
            );

            return { success: true, cart };
          } catch (error) {
            return {
              success: false,
              error: this.getErrorMessage(
                error,
                'Unable to update cart item.',
              ),
            };
          }
        },
      }),
      removeFromCart: tool({
        description:
          'Remove a product from the current cart using its product ID.',
        inputSchema: z.object({
          productId: z.uuid().describe('Product ID to remove from the cart'),
        }),
        execute: async ({ productId }) => {
          try {
            const cart = await this.cartService.removeItem(cartId, productId);

            return { success: true, cart };
          } catch (error) {
            return {
              success: false,
              error: this.getErrorMessage(
                error,
                'Unable to remove item from cart.',
              ),
            };
          }
        },
      }),
    };
  }

  private getErrorMessage(error: unknown, fallback: string): string {
    return error instanceof Error && error.message ? error.message : fallback;
  }
}
