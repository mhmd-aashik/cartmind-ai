'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { DefaultChatTransport } from 'ai';
import { useChat } from '@ai-sdk/react';
import { CartDrawer } from '@/components/cart-drawer';
import { CartPanel } from '@/components/cart-panel';
import { ChatPanel } from '@/components/chat-panel';
import { Sidebar } from '@/components/sidebar';
import {
  clearCart as clearCartRequest,
  createCart,
  getCart,
  removeCartItem,
  updateCartItem,
} from '@/lib/api';
import { mealIdeas } from '@/lib/meal-ideas';
import {
  API_URL,
  type AgentUIMessage,
  type CartData,
  type CartStreamPayload,
} from '@/lib/types';

const SESSION_STORAGE_KEY = 'cartmind.sessionId';
const CART_STORAGE_KEY = 'cartmind.cartId';
const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function readStorage(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeStorage(key: string, value: string): void {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // Ignore storage failures (private mode, quota).
  }
}

function removeStorage(key: string): void {
  try {
    window.localStorage.removeItem(key);
  } catch {
    // Ignore storage failures.
  }
}

export function ShoppingWorkspace() {
  const [sessionId, setSessionId] = useState<string | null>(null);
  const sessionIdRef = useRef<string | null>(null);

  const [cart, setCart] = useState<CartData | null>(null);
  const cartRef = useRef<CartData | null>(null);
  const cartIdRef = useRef<string | null>(null);

  const [cartLoading, setCartLoading] = useState(true);
  const [cartError, setCartError] = useState<string | null>(null);
  const [updatingProductIds, setUpdatingProductIds] = useState<Set<string>>(
    new Set(),
  );
  const [highlightedProductIds, setHighlightedProductIds] = useState<
    Set<string>
  >(new Set());
  const [cartPulse, setCartPulse] = useState(0);
  const highlightTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [cartDrawerOpen, setCartDrawerOpen] = useState(false);
  const [input, setInput] = useState('');
  const initPromiseRef = useRef<Promise<void> | null>(null);

  const highlightChanges = useCallback(
    (previous: CartData, next: CartData) => {
      const changed = new Set<string>();

      for (const item of next.items) {
        const oldItem = previous.items.find(
          (entry) => entry.productId === item.productId,
        );

        if (!oldItem || oldItem.quantity !== item.quantity) {
          changed.add(item.productId);
        }
      }

      if (changed.size === 0) {
        return;
      }

      setHighlightedProductIds(changed);
      setCartPulse((value) => value + 1);

      if (highlightTimerRef.current) {
        clearTimeout(highlightTimerRef.current);
      }

      highlightTimerRef.current = setTimeout(() => {
        setHighlightedProductIds(new Set());
      }, 1600);
    },
    [],
  );

  const applyCart = useCallback(
    (next: CartData, options?: { animate?: boolean }) => {
      const previous = cartRef.current;

      if (options?.animate && previous && previous.id === next.id) {
        highlightChanges(previous, next);
      }

      cartRef.current = next;
      cartIdRef.current = next.id;
      setCart(next);

      if (next.sessionId) {
        sessionIdRef.current = next.sessionId;
        setSessionId(next.sessionId);
        writeStorage(SESSION_STORAGE_KEY, next.sessionId);
      }

      writeStorage(CART_STORAGE_KEY, next.id);
    },
    [highlightChanges],
  );

  const refreshCart = useCallback(
    async (options?: { animate?: boolean }) => {
      const cartId = cartIdRef.current;

      if (!cartId) {
        return;
      }

      try {
        const next = await getCart(cartId);
        applyCart(next, options);
        setCartError(null);
      } catch (error) {
        setCartError(
          error instanceof Error
            ? error.message
            : 'Unable to refresh your cart.',
        );
      }
    },
    [applyCart],
  );

  const onDataRef = useRef<(part: unknown) => void>(() => {});
  const onFinishRef = useRef<(event: { isError?: boolean }) => void>(() => {});
  const onErrorRef = useRef<() => void>(() => {});

  const transport = useMemo(
    () =>
      new DefaultChatTransport<AgentUIMessage>({
        api: `${API_URL}/agent/chat/stream`,
        prepareSendMessagesRequest: ({ messages }) => {
          const lastUser = [...messages]
            .reverse()
            .find((message) => message.role === 'user');
          const text = lastUser
            ? lastUser.parts
                .map((part) => {
                  const record = part as Record<string, unknown>;
                  return record.type === 'text' &&
                    typeof record.text === 'string'
                    ? record.text
                    : '';
                })
                .join('')
                .trim()
            : '';

          return {
            body: {
              message: text,
              sessionId: sessionIdRef.current,
            },
          };
        },
      }),
    [],
  );

  const {
    messages,
    sendMessage,
    setMessages,
    status,
    stop,
    error,
    clearError,
  } = useChat<AgentUIMessage>({
    transport,
    onData: (part) => onDataRef.current(part),
    onFinish: (event) => onFinishRef.current(event),
    onError: () => onErrorRef.current(),
  });

  onDataRef.current = (part) => {
    const record = part as { type?: string; data?: unknown };

    if (record.type !== 'data-cart') {
      return;
    }

    const payload = record.data as CartStreamPayload | undefined;

    if (payload?.cart) {
      applyCart(payload.cart, { animate: true });
      setCartError(null);
      setCartLoading(false);
    }
  };

  onFinishRef.current = (event) => {
    if (!event.isError) {
      void refreshCart({ animate: true });
    }
  };

  onErrorRef.current = () => {
    void refreshCart();
  };

  useEffect(() => {
    if (initPromiseRef.current) {
      return;
    }

    initPromiseRef.current = (async () => {
      const storedSession = readStorage(SESSION_STORAGE_KEY);
      const storedCartId = readStorage(CART_STORAGE_KEY);
      const sid =
        storedSession && UUID_PATTERN.test(storedSession)
          ? storedSession
          : crypto.randomUUID();

      sessionIdRef.current = sid;
      setSessionId(sid);
      writeStorage(SESSION_STORAGE_KEY, sid);
      setCartLoading(true);

      try {
        if (storedCartId) {
          try {
            const existing = await getCart(storedCartId);
            applyCart(existing);
            return;
          } catch {
            removeStorage(CART_STORAGE_KEY);
            cartIdRef.current = null;
          }
        }

        const created = await createCart(sid);
        applyCart(created);
      } catch (error) {
        setCartError(
          error instanceof Error
            ? error.message
            : 'Unable to load your cart.',
        );
      } finally {
        setCartLoading(false);
      }
    })();
  }, [applyCart]);

  useEffect(
    () => () => {
      if (highlightTimerRef.current) {
        clearTimeout(highlightTimerRef.current);
      }
    },
    [],
  );

  const isBusy = status === 'submitted' || status === 'streaming';

  const handleSend = useCallback(
    (raw: string) => {
      const text = raw.trim();

      if (
        !text ||
        !sessionIdRef.current ||
        status === 'submitted' ||
        status === 'streaming'
      ) {
        return;
      }

      clearError();
      setInput('');
      void sendMessage({ text }).catch(() => {
        // Errors are surfaced through useChat's error state.
      });
    },
    [clearError, sendMessage, status],
  );

  const handleNewConversation = useCallback(() => {
    stop();
    setMessages([]);
    clearError();
    setInput('');
    setCartDrawerOpen(false);
    setHighlightedProductIds(new Set());

    cartIdRef.current = null;
    cartRef.current = null;
    setCart(null);
    setCartError(null);

    const nextSession = crypto.randomUUID();
    sessionIdRef.current = nextSession;
    setSessionId(nextSession);
    writeStorage(SESSION_STORAGE_KEY, nextSession);
    removeStorage(CART_STORAGE_KEY);

    setCartLoading(true);

    void (async () => {
      try {
        const created = await createCart(nextSession);
        applyCart(created);
      } catch (error) {
        setCartError(
          error instanceof Error
            ? error.message
            : 'Unable to start a new cart.',
        );
      } finally {
        setCartLoading(false);
      }
    })();
  }, [applyCart, clearError, setMessages, stop]);

  const runCartMutation = useCallback(
    async (productId: string | null, request: () => Promise<CartData>) => {
      if (productId) {
        setUpdatingProductIds((previous) =>
          new Set(previous).add(productId),
        );
      }

      setCartError(null);

      try {
        const updated = await request();
        applyCart(updated);
      } catch (error) {
        setCartError(
          error instanceof Error
            ? error.message
            : 'Unable to update your cart.',
        );
      } finally {
        if (productId) {
          setUpdatingProductIds((previous) => {
            const next = new Set(previous);
            next.delete(productId);
            return next;
          });
        }
      }
    },
    [applyCart],
  );

  const handleUpdateQuantity = useCallback(
    (productId: string, quantity: number) => {
      const cartId = cartIdRef.current;

      if (!cartId || quantity < 1) {
        return;
      }

      void runCartMutation(productId, () =>
        updateCartItem(cartId, productId, quantity),
      );
    },
    [runCartMutation],
  );

  const handleRemoveItem = useCallback(
    (productId: string) => {
      const cartId = cartIdRef.current;

      if (!cartId) {
        return;
      }

      void runCartMutation(productId, () =>
        removeCartItem(cartId, productId),
      );
    },
    [runCartMutation],
  );

  const handleClearCart = useCallback(() => {
    const cartId = cartIdRef.current;

    if (!cartId || !cartRef.current?.items.length) {
      return;
    }

    if (!window.confirm('Remove all items from your cart?')) {
      return;
    }

    void runCartMutation(null, () => clearCartRequest(cartId));
  }, [runCartMutation]);

  const handleRetryCart = useCallback(() => {
    const sid = sessionIdRef.current;

    if (!sid) {
      return;
    }

    setCartLoading(true);
    setCartError(null);

    void (async () => {
      try {
        const cartId = cartIdRef.current;

        if (cartId) {
          try {
            applyCart(await getCart(cartId));
            return;
          } catch {
            cartIdRef.current = null;
            removeStorage(CART_STORAGE_KEY);
          }
        }

        applyCart(await createCart(sid));
      } catch (error) {
        setCartError(
          error instanceof Error
            ? error.message
            : 'Unable to load your cart.',
        );
      } finally {
        setCartLoading(false);
      }
    })();
  }, [applyCart]);

  const cartCount =
    cart?.items.reduce((total, item) => total + item.quantity, 0) ?? 0;
  const cartPanelProps = {
    cart,
    loading: cartLoading,
    error: cartError,
    highlightedProductIds,
    updatingProductIds,
    pulseKey: cartPulse,
    onUpdateQuantity: handleUpdateQuantity,
    onRemoveItem: handleRemoveItem,
    onClearCart: handleClearCart,
    onRetry: handleRetryCart,
  };

  return (
    <div className="flex h-dvh overflow-hidden bg-white text-neutral-950">
      <Sidebar
        collapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed((value) => !value)}
        onNewConversation={handleNewConversation}
      />

      <main className="flex min-w-0 flex-1 flex-col">
        <ChatPanel
          messages={messages}
          input={input}
          onInputChange={setInput}
          onSend={handleSend}
          onStop={stop}
          isBusy={isBusy}
          sessionReady={Boolean(sessionId)}
          error={error}
          onDismissError={clearError}
          onNewConversation={handleNewConversation}
          onOpenCart={() => setCartDrawerOpen(true)}
          cartCount={cartCount}
          cartPulse={cartPulse}
          mealIdeas={mealIdeas}
        />
      </main>

      <aside className="hidden h-dvh w-[380px] shrink-0 border-l border-neutral-200 bg-white lg:block">
        <CartPanel {...cartPanelProps} />
      </aside>

      <CartDrawer
        open={cartDrawerOpen}
        onClose={() => setCartDrawerOpen(false)}
        {...cartPanelProps}
      />
    </div>
  );
}
