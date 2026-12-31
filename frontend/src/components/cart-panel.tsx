'use client';

import {
  AlertCircle,
  LoaderCircle,
  Minus,
  Package,
  Plus,
  RefreshCw,
  ShoppingBag,
  Trash2,
  X,
} from 'lucide-react';
import { formatAed } from '@/lib/format';
import type { CartData } from '@/lib/types';

export interface CartPanelProps {
  cart: CartData | null;
  loading: boolean;
  error: string | null;
  highlightedProductIds: Set<string>;
  updatingProductIds: Set<string>;
  pulseKey: number;
  onUpdateQuantity: (productId: string, quantity: number) => void;
  onRemoveItem: (productId: string) => void;
  onClearCart: () => void;
  onRetry: () => void;
  onClose?: () => void;
}

function CartSkeleton() {
  return (
    <div className="space-y-3 p-4" aria-label="Loading cart">
      {[0, 1, 2].map((item) => (
        <div
          key={item}
          className="flex gap-3 rounded-2xl border border-neutral-200 p-3"
        >
          <div className="loading-line size-14 shrink-0 rounded-xl" />
          <div className="flex-1 space-y-2 py-1">
            <div className="loading-line w-2/3" />
            <div className="loading-line w-1/3" />
            <div className="loading-line w-1/2" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function CartPanel({
  cart,
  loading,
  error,
  highlightedProductIds,
  updatingProductIds,
  pulseKey,
  onUpdateQuantity,
  onRemoveItem,
  onClearCart,
  onRetry,
  onClose,
}: CartPanelProps) {
  const items = cart?.items ?? [];
  const itemCount = items.reduce((sum, item) => sum + item.quantity, 0);
  const total = cart?.total ?? '0.00';

  return (
    <div className="flex h-full min-h-0 w-full flex-col bg-white">
      <header className="flex shrink-0 items-center justify-between gap-3 border-b border-neutral-200/80 px-5 py-4">
        <div className="flex items-center gap-2.5">
          <span className="grid size-9 place-items-center rounded-xl bg-emerald-50 text-emerald-700">
            <ShoppingBag className="size-[18px]" strokeWidth={1.9} />
          </span>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-[15px] font-semibold tracking-[-0.01em] text-neutral-950">
                Your cart
              </h2>
              <span
                key={pulseKey}
                className="animate-badge-pop grid min-w-5 place-items-center rounded-full bg-emerald-600 px-1.5 py-0.5 text-[10px] font-semibold text-white"
              >
                {itemCount}
              </span>
            </div>
            <p className="mt-0.5 text-[11px] text-neutral-500">
              {itemCount === 1 ? '1 item' : `${itemCount} items`} · AED
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1">
          {loading && cart && (
            <LoaderCircle
              className="mr-1 size-3.5 animate-spin text-emerald-600"
              aria-label="Refreshing cart"
            />
          )}
          {items.length > 0 && (
            <button
              type="button"
              onClick={onClearCart}
              aria-label="Clear cart"
              title="Clear cart"
              className="grid size-8 place-items-center rounded-lg text-neutral-400 transition hover:bg-red-50 hover:text-red-600"
            >
              <Trash2 className="size-4" strokeWidth={1.8} />
            </button>
          )}
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close cart"
              className="grid size-8 place-items-center rounded-lg text-neutral-400 transition hover:bg-neutral-100 hover:text-neutral-700"
            >
              <X className="size-4" />
            </button>
          )}
        </div>
      </header>

      <div className="scrollbar-subtle min-h-0 flex-1 overflow-y-auto">
        {error && (
          <div
            role="alert"
            className="mx-4 mt-4 flex items-start justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-3 py-2.5 text-xs leading-5 text-red-700"
          >
            <div className="flex items-start gap-2">
              <AlertCircle className="mt-0.5 size-3.5 shrink-0" />
              <span>{error}</span>
            </div>
            <button
              type="button"
              onClick={onRetry}
              aria-label="Retry loading cart"
              className="grid size-6 shrink-0 place-items-center rounded-md text-red-500 transition hover:bg-red-100"
            >
              <RefreshCw className="size-3.5" />
            </button>
          </div>
        )}

        {loading && !cart ? (
          <CartSkeleton />
        ) : items.length === 0 ? (
          <div className="animate-fade flex h-full min-h-[280px] flex-col items-center justify-center px-8 py-10 text-center">
            <span className="grid size-14 place-items-center rounded-2xl border border-emerald-100 bg-emerald-50 text-emerald-600">
              <ShoppingBag className="size-6" strokeWidth={1.7} />
            </span>
            <p className="mt-4 text-sm font-semibold text-neutral-900">
              Your cart is empty
            </p>
            <p className="mt-1.5 max-w-[230px] text-xs leading-5 text-neutral-500">
              Ask CartMind to plan a meal and the ingredients will appear here
              automatically.
            </p>
          </div>
        ) : (
          <ul className="space-y-2.5 p-4">
            {items.map((item) => {
              const highlighted = highlightedProductIds.has(item.productId);
              const updating = updatingProductIds.has(item.productId);
              const atMaxStock = item.quantity >= item.stock;

              return (
                <li
                  key={item.productId}
                  className={`rounded-2xl border p-3 transition-all duration-300 ${
                    highlighted
                      ? 'animate-cart-item border-emerald-300 bg-emerald-50/60 ring-2 ring-emerald-100'
                      : 'border-neutral-200 bg-white'
                  }`}
                >
                  <div className="flex gap-3">
                    <div className="relative size-14 shrink-0 overflow-hidden rounded-xl border border-neutral-200 bg-neutral-50">
                      {item.imageUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={item.imageUrl}
                          alt={item.name}
                          className="size-full object-cover"
                        />
                      ) : (
                        <span className="grid size-full place-items-center text-emerald-600">
                          <Package className="size-5" strokeWidth={1.6} />
                        </span>
                      )}
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium text-neutral-900">
                            {item.name}
                          </p>
                          <p className="mt-0.5 text-[11px] text-neutral-500">
                            {formatAed(item.price)} / {item.unit}
                          </p>
                        </div>
                        <p className="shrink-0 text-sm font-semibold text-neutral-900 tabular-nums">
                          {formatAed(item.lineTotal)}
                        </p>
                      </div>

                      <div className="mt-2.5 flex items-center justify-between gap-2">
                        <div className="inline-flex items-center rounded-full border border-neutral-200 bg-neutral-50 p-0.5">
                          <button
                            type="button"
                            onClick={() =>
                              onUpdateQuantity(
                                item.productId,
                                item.quantity - 1,
                              )
                            }
                            disabled={item.quantity <= 1 || updating}
                            aria-label={`Decrease ${item.name} quantity`}
                            className="grid size-7 place-items-center rounded-full text-neutral-600 transition hover:bg-white hover:text-neutral-900 disabled:cursor-not-allowed disabled:opacity-35 disabled:hover:bg-transparent"
                          >
                            <Minus className="size-3.5" />
                          </button>

                          <span className="grid min-w-7 place-items-center text-xs font-medium text-neutral-900 tabular-nums">
                            {updating ? (
                              <LoaderCircle className="size-3.5 animate-spin text-emerald-600" />
                            ) : (
                              item.quantity
                            )}
                          </span>

                          <button
                            type="button"
                            onClick={() =>
                              onUpdateQuantity(
                                item.productId,
                                item.quantity + 1,
                              )
                            }
                            disabled={atMaxStock || updating}
                            aria-label={`Increase ${item.name} quantity`}
                            className="grid size-7 place-items-center rounded-full text-neutral-600 transition hover:bg-white hover:text-neutral-900 disabled:cursor-not-allowed disabled:opacity-35 disabled:hover:bg-transparent"
                          >
                            <Plus className="size-3.5" />
                          </button>
                        </div>

                        <div className="flex items-center gap-2">
                          {atMaxStock && (
                            <span className="text-[10px] font-medium text-amber-600">
                              Max stock
                            </span>
                          )}
                          <button
                            type="button"
                            onClick={() => onRemoveItem(item.productId)}
                            disabled={updating}
                            aria-label={`Remove ${item.name}`}
                            className="grid size-7 place-items-center rounded-full text-neutral-400 transition hover:bg-red-50 hover:text-red-600 disabled:opacity-40"
                          >
                            <Trash2 className="size-3.5" strokeWidth={1.8} />
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <footer className="shrink-0 border-t border-neutral-200 bg-white px-5 pt-4 pb-5">
        <div className="space-y-2 text-sm">
          <div className="flex items-center justify-between text-neutral-500">
            <span>Subtotal</span>
            <span className="tabular-nums">{formatAed(total)}</span>
          </div>
          <div className="flex items-center justify-between text-neutral-500">
            <span>Items</span>
            <span className="tabular-nums">{itemCount}</span>
          </div>
        </div>

        <div className="mt-3 flex items-baseline justify-between border-t border-dashed border-neutral-200 pt-3">
          <span className="text-sm font-medium text-neutral-900">Total</span>
          <span className="text-xl font-semibold tracking-[-0.02em] text-neutral-950 tabular-nums">
            {formatAed(total)}
          </span>
        </div>

        <p className="mt-2 text-[11px] text-neutral-400">
          All prices are shown in UAE Dirhams.
        </p>
      </footer>
    </div>
  );
}
