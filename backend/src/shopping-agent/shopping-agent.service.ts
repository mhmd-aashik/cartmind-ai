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
9. All prices and cart totals are in UAE Dirhams (AED). Always display amounts in AED, never in USD or with "$".
10. If a product search tool returns an error, report that the search failed instead of treating it as an empty catalog.

Keep the final response concise: summarize what is in the cart, the total in AED, and anything missing or unavailable.`;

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
      this.logProviderError('POST /agent/chat provider request failed', error);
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
    this.logProviderError(
      'POST /agent/chat/stream provider request failed',
      error,
    );

    return STREAM_ERROR_MESSAGE;
  }

  private logProviderError(context: string, error: unknown): void {
    const details = this.getProviderErrorDetails(error);
    const status = details.status === undefined ? 'n/a' : details.status;
    const code = details.code ? `, code=${details.code}` : '';
    const responseBody = details.responseBody
      ? `, responseBody=${details.responseBody}`
      : '';
    const url = details.url ? `, url=${details.url}` : '';

    this.logger.error(
      `${context}: provider=openrouter, model=${this.aiService.chatModel}, error=${details.name}, httpStatus=${status}${code}, message=${details.message}${responseBody}${url}`,
    );
  }

  private getProviderErrorDetails(error: unknown): {
    name: string;
    message: string;
    status?: number | string;
    code?: string;
    responseBody?: string;
    url?: string;
  } {
    let current: unknown = error;
    const seen = new Set<unknown>();

    while (
      current &&
      typeof current === 'object' &&
      !seen.has(current) &&
      ('lastError' in current || 'cause' in current)
    ) {
      seen.add(current);
      const wrapped = current as { lastError?: unknown; cause?: unknown };
      const next = wrapped.lastError ?? wrapped.cause;

      if (!next) {
        break;
      }

      current = next;
    }

    const record =
      current && typeof current === 'object'
        ? (current as Record<string, unknown>)
        : {};
    const statusValue = record.statusCode ?? record.status;
    const codeValue = record.code ?? record.errorCode;
    const responseBodyValue = record.responseBody ?? record.data;

    return {
      name: typeof record.name === 'string' ? record.name : 'Error',
      message: this.sanitize(
        typeof record.message === 'string'
          ? record.message
          : String(current),
      ),
      status:
        typeof statusValue === 'number' || typeof statusValue === 'string'
          ? statusValue
          : undefined,
      code: typeof codeValue === 'string' ? this.sanitize(codeValue) : undefined,
      responseBody:
        responseBodyValue === undefined
          ? undefined
          : this.truncate(
              this.sanitize(this.stringifyErrorDetail(responseBodyValue)),
              1000,
            ),
      url: typeof record.url === 'string' ? this.sanitize(record.url) : undefined,
    };
  }

  private sanitize(value: string): string {
    const apiKey = process.env.OPENROUTER_API_KEY;
    let sanitized = value;

    if (apiKey) {
      sanitized = sanitized.split(apiKey).join('[REDACTED]');
    }

    return sanitized
      .replace(/Bearer\s+[^\s"']+/gi, 'Bearer [REDACTED]')
      .replace(/sk-or-[A-Za-z0-9._-]+/g, '[REDACTED]')
      .replace(/sk-[A-Za-z0-9_-]{16,}/g, '[REDACTED]');
  }

  private stringifyErrorDetail(value: unknown): string {
    if (typeof value === 'string') {
      return value;
    }

    try {
      return JSON.stringify(value);
    } catch {
      return String(value);
    }
  }

  private truncate(value: string, maxLength: number): string {
    return value.length > maxLength
      ? `${value.slice(0, maxLength)}...`
      : value;
  }

  private createTools(cartId: string) {
    return {
      searchProducts: tool({
        description:
          'Search the grocery catalog for real products by ingredient, dish, or food name. Product prices are in AED. Always search before adding a product.',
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
            const message = this.sanitize(
              this.getErrorMessage(error, 'Product search failed.'),
            );
            this.logger.error(`searchProducts tool failed: ${message}`);
            throw new Error(message);
          }
        },
      }),
      getCart: tool({
        description:
          'Get the current session cart with its items, quantities, database prices, and total in AED.',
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
