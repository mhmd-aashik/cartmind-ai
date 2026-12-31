'use client';

import { useEffect, useRef } from 'react';
import {
  AlertCircle,
  Plus,
  ShoppingBag,
  ShoppingBasket,
  Sparkles,
  X,
} from 'lucide-react';
import { ChatMessage } from '@/components/chat-message';
import { MealCards } from '@/components/meal-cards';
import { PromptComposer } from '@/components/prompt-composer';
import type { AgentUIMessage, MealIdea } from '@/lib/types';

interface ChatPanelProps {
  messages: AgentUIMessage[];
  input: string;
  onInputChange: (value: string) => void;
  onSend: (message: string) => void;
  onStop: () => void;
  isBusy: boolean;
  sessionReady: boolean;
  error?: Error;
  onDismissError: () => void;
  onNewConversation: () => void;
  onOpenCart: () => void;
  cartCount: number;
  cartPulse: number;
  mealIdeas: MealIdea[];
}

function getFriendlyError(error: Error): string {
  if (/fetch|network|connection|failed to fetch/i.test(error.message)) {
    return 'Could not reach the assistant. Make sure the CartMind backend is running and try again.';
  }

  return error.message || 'Something went wrong while contacting the assistant.';
}

function ErrorNotice({
  error,
  onDismiss,
}: {
  error: Error;
  onDismiss: () => void;
}) {
  return (
    <div
      role="alert"
      className="animate-fade flex items-start justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-3.5 py-3 text-xs leading-5 text-red-700"
    >
      <div className="flex items-start gap-2">
        <AlertCircle className="mt-0.5 size-4 shrink-0" />
        <span>{getFriendlyError(error)}</span>
      </div>
      <button
        type="button"
        onClick={onDismiss}
        aria-label="Dismiss error"
        className="grid size-6 shrink-0 place-items-center rounded-md text-red-500 transition hover:bg-red-100"
      >
        <X className="size-3.5" />
      </button>
    </div>
  );
}

function ThinkingBubble() {
  return (
    <div className="animate-fade flex gap-3">
      <span className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-xl bg-emerald-50 text-emerald-600">
        <Sparkles className="size-4" strokeWidth={2} />
      </span>
      <div className="flex items-center gap-2 rounded-2xl border border-neutral-200 bg-neutral-50 px-3.5 py-2.5">
        <span className="flex items-center gap-1" aria-hidden="true">
          <span className="typing-dot" />
          <span className="typing-dot" />
          <span className="typing-dot" />
        </span>
        <span className="text-xs text-neutral-500">Planning your basket…</span>
      </div>
    </div>
  );
}

function hasVisibleAssistantParts(message: AgentUIMessage): boolean {
  return message.parts.some((part) => {
    const record = part as Record<string, unknown>;
    const type = typeof record.type === 'string' ? record.type : '';

    if (type === 'text') {
      return typeof record.text === 'string' && record.text.trim().length > 0;
    }

    return type === 'dynamic-tool' || type.startsWith('tool-');
  });
}

export function ChatPanel({
  messages,
  input,
  onInputChange,
  onSend,
  onStop,
  isBusy,
  sessionReady,
  error,
  onDismissError,
  onNewConversation,
  onOpenCart,
  cartCount,
  cartPulse,
  mealIdeas,
}: ChatPanelProps) {
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const lastMessage = messages.at(-1);
  const showWelcome = messages.length === 0;
  const showThinking =
    !showWelcome &&
    isBusy &&
    (!lastMessage ||
      lastMessage.role === 'user' ||
      (lastMessage.role === 'assistant' &&
        !hasVisibleAssistantParts(lastMessage)));

  useEffect(() => {
    if (showWelcome) {
      return;
    }

    messagesEndRef.current?.scrollIntoView({ block: 'end' });
  }, [messages, isBusy, showWelcome]);

  const sendPrompt = (prompt: string) => {
    if (!sessionReady || isBusy) {
      return;
    }

    onSend(prompt);
  };

  return (
    <section className="flex min-h-0 flex-1 flex-col bg-white">
      <header className="flex h-16 shrink-0 items-center justify-between gap-3 border-b border-neutral-200/80 px-4 sm:px-6">
        <div className="flex items-center gap-2.5">
          <div className="flex items-center gap-2.5 lg:hidden">
            <span className="grid size-8 place-items-center rounded-xl bg-emerald-600 text-white">
              <ShoppingBasket className="size-4" strokeWidth={2} />
            </span>
            <span className="text-[15px] font-semibold tracking-[-0.02em] text-neutral-950">
              CartMind
            </span>
          </div>
          <div className="hidden items-center gap-2.5 lg:flex">
            <span className="text-sm font-medium text-neutral-900">
              Assistant
            </span>
            <span className="rounded-full border border-neutral-200 bg-neutral-50 px-2 py-0.5 text-[11px] text-neutral-500">
              AI grocery planning
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <span className="hidden items-center gap-1.5 rounded-full border border-emerald-100 bg-emerald-50 px-2.5 py-1 text-[11px] font-medium text-emerald-700 sm:inline-flex">
            <span
              className={`size-1.5 rounded-full bg-emerald-500 ${isBusy ? 'animate-pulse' : ''}`}
            />
            {isBusy ? 'Planning your basket' : 'Prices in AED'}
          </span>

          <button
            type="button"
            onClick={onNewConversation}
            aria-label="New conversation"
            title="New conversation"
            className="grid size-9 place-items-center rounded-full border border-neutral-200 bg-white text-neutral-500 transition hover:border-neutral-300 hover:bg-neutral-50 hover:text-neutral-900 lg:hidden"
          >
            <Plus className="size-4" />
          </button>

          <button
            type="button"
            onClick={onOpenCart}
            aria-label={`Open cart with ${cartCount} items`}
            className="relative inline-flex items-center gap-2 rounded-full border border-neutral-200 bg-white px-3 py-2 text-xs font-medium text-neutral-700 transition hover:border-neutral-300 hover:bg-neutral-50 lg:hidden"
          >
            <ShoppingBag className="size-4" strokeWidth={1.9} />
            Cart
            {cartCount > 0 && (
              <span
                key={cartPulse}
                className="animate-badge-pop grid min-w-5 place-items-center rounded-full bg-emerald-600 px-1.5 py-0.5 text-[10px] font-semibold text-white"
              >
                {cartCount}
              </span>
            )}
          </button>
        </div>
      </header>

      {showWelcome ? (
        <div className="scrollbar-subtle flex-1 overflow-y-auto">
          <div className="mx-auto flex min-h-full w-full max-w-4xl flex-col items-center justify-center px-4 py-10 text-center sm:px-6 lg:py-14">
            <div className="animate-rise inline-flex items-center gap-2 rounded-full border border-emerald-100 bg-emerald-50 px-3 py-1.5 text-xs font-medium text-emerald-700">
              <Sparkles className="size-3.5" strokeWidth={2} />
              AI grocery assistant
            </div>

            <h1 className="animate-rise animate-rise-delay-1 mt-5 max-w-3xl text-4xl leading-[1.08] font-semibold tracking-[-0.04em] text-balance text-neutral-950 sm:text-5xl lg:text-[56px]">
              Your groceries,{' '}
              <span className="text-emerald-600">powered by AI.</span>
            </h1>

            <p className="animate-rise animate-rise-delay-1 mt-4 max-w-xl text-[15px] leading-7 text-pretty text-neutral-500">
              Tell CartMind what you&apos;re cooking, who you&apos;re feeding,
              and your budget. It finds real ingredients and builds your cart
              in AED.
            </p>

            <div className="animate-rise animate-rise-delay-2 mt-8 w-full max-w-2xl">
              <PromptComposer
                value={input}
                onChange={onInputChange}
                onSubmit={onSend}
                onStop={onStop}
                isBusy={isBusy}
                disabled={!sessionReady}
                placeholder={
                  sessionReady
                    ? undefined
                    : 'Setting up your shopping session…'
                }
              />
            </div>

            {error && (
              <div className="mt-4 w-full max-w-2xl text-left">
                <ErrorNotice error={error} onDismiss={onDismissError} />
              </div>
            )}

            <div className="animate-rise animate-rise-delay-3 mt-10 w-full">
              <div className="mb-3 flex items-center justify-between gap-3 text-left">
                <p className="text-xs font-medium text-neutral-500">
                  Meal ideas to get started
                </p>
                <p className="hidden text-[11px] text-neutral-400 sm:block">
                  Tap a card to plan with CartMind
                </p>
              </div>
              <MealCards
                ideas={mealIdeas}
                onSelect={sendPrompt}
                disabled={!sessionReady || isBusy}
              />
            </div>
          </div>
        </div>
      ) : (
        <>
          <div className="scrollbar-subtle flex-1 overflow-y-auto">
            <div className="mx-auto w-full max-w-3xl space-y-6 px-4 py-6 sm:px-6">
              {messages.map((message) => (
                <ChatMessage key={message.id} message={message} />
              ))}
              {showThinking && <ThinkingBubble />}
              {error && (
                <ErrorNotice error={error} onDismiss={onDismissError} />
              )}
              <div ref={messagesEndRef} />
            </div>
          </div>

          <div className="shrink-0 border-t border-neutral-100 bg-white/95 px-4 py-4 backdrop-blur sm:px-6">
            <div className="mx-auto w-full max-w-3xl">
              <PromptComposer
                value={input}
                onChange={onInputChange}
                onSubmit={onSend}
                onStop={onStop}
                isBusy={isBusy}
                disabled={!sessionReady}
              />
              <p className="mt-2 text-center text-[11px] text-neutral-400">
                CartMind can make mistakes. Check quantities and stock before
                ordering.
              </p>
            </div>
          </div>
        </>
      )}
    </section>
  );
}
