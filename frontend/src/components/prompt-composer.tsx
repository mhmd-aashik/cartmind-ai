'use client';

import { useRef, type FormEvent, type KeyboardEvent } from 'react';
import { ArrowUp, BadgeCheck, Square } from 'lucide-react';

interface PromptComposerProps {
  value: string;
  onChange: (value: string) => void;
  onSubmit: (value: string) => void;
  onStop?: () => void;
  isBusy: boolean;
  disabled?: boolean;
  placeholder?: string;
}

export function PromptComposer({
  value,
  onChange,
  onSubmit,
  onStop,
  isBusy,
  disabled = false,
  placeholder = 'Ask CartMind to plan a meal, build a list, or stay under budget…',
}: PromptComposerProps) {
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const submit = (event?: FormEvent<HTMLFormElement>) => {
    event?.preventDefault();

    if (disabled || isBusy || !value.trim()) {
      return;
    }

    onSubmit(value.trim());
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      submit();
    }
  };

  return (
    <form onSubmit={submit} className="w-full">
      <div className="rounded-2xl border border-neutral-200 bg-white p-2 shadow-[0_2px_16px_rgba(0,0,0,0.04)] transition-all duration-200 focus-within:border-emerald-300 focus-within:ring-4 focus-within:ring-emerald-500/10 focus-within:shadow-[0_4px_24px_rgba(5,150,105,0.08)]">
        <label htmlFor="chat-prompt" className="sr-only">
          Message CartMind
        </label>
        <textarea
          id="chat-prompt"
          ref={textareaRef}
          rows={1}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          disabled={disabled}
          className="max-h-40 min-h-[48px] w-full resize-none bg-transparent px-3 py-2.5 text-[15px] leading-6 text-neutral-900 caret-emerald-600 outline-none placeholder:text-neutral-400 focus:outline-none focus-visible:outline-none disabled:cursor-not-allowed"
        />

        <div className="flex items-center justify-between gap-3 px-2 pb-1">
          <span className="flex items-center gap-1.5 text-xs text-neutral-400">
            <BadgeCheck className="size-3.5 text-emerald-600" />
            Prices in AED · Enter to send
          </span>

          {isBusy ? (
            <button
              type="button"
              onClick={onStop}
              aria-label="Stop generating"
              className="grid size-9 shrink-0 place-items-center rounded-full border border-neutral-200 bg-white text-neutral-700 transition hover:bg-neutral-50"
            >
              <Square className="size-3.5 fill-current" />
            </button>
          ) : (
            <button
              type="submit"
              disabled={disabled || !value.trim()}
              aria-label="Send message"
              className="grid size-9 shrink-0 place-items-center rounded-full bg-emerald-600 text-white transition-all duration-200 hover:bg-emerald-700 disabled:cursor-not-allowed disabled:bg-neutral-200 disabled:text-neutral-400"
            >
              <ArrowUp className="size-[18px]" strokeWidth={2.2} />
            </button>
          )}
        </div>
      </div>
    </form>
  );
}
