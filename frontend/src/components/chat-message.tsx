'use client';

import {
  AlertCircle,
  Check,
  LoaderCircle,
  Search,
  ShoppingCart,
  Sparkles,
  Trash2,
  type LucideIcon,
} from 'lucide-react';
import { Markdown } from '@/components/markdown';
import type { AgentUIMessage } from '@/lib/types';

type MessagePart = AgentUIMessage['parts'][number];

interface ToolPartInfo {
  toolName: string;
  state?: string;
  input?: unknown;
  output?: unknown;
  errorText?: string;
}

const TOOL_META: Record<string, { active: string; done: string; icon: LucideIcon }> = {
  searchProducts: {
    active: 'Searching products',
    done: 'Products found',
    icon: Search,
  },
  getCart: {
    active: 'Checking cart',
    done: 'Cart checked',
    icon: ShoppingCart,
  },
  addToCart: {
    active: 'Adding to cart',
    done: 'Added to cart',
    icon: ShoppingCart,
  },
  updateCartItem: {
    active: 'Updating cart',
    done: 'Cart updated',
    icon: ShoppingCart,
  },
  removeFromCart: {
    active: 'Removing from cart',
    done: 'Removed from cart',
    icon: Trash2,
  },
};

function getText(part: MessagePart): string | null {
  const record = part as Record<string, unknown>;
  return record.type === 'text' && typeof record.text === 'string'
    ? record.text
    : null;
}

function getToolPartInfo(part: MessagePart): ToolPartInfo | null {
  const record = part as Record<string, unknown>;
  const type = typeof record.type === 'string' ? record.type : '';

  if (type === 'dynamic-tool') {
    return {
      toolName:
        typeof record.toolName === 'string' ? record.toolName : 'tool',
      state: typeof record.state === 'string' ? record.state : undefined,
      input: record.input,
      output: record.output,
      errorText:
        typeof record.errorText === 'string' ? record.errorText : undefined,
    };
  }

  if (type.startsWith('tool-')) {
    return {
      toolName: type.slice(5),
      state: typeof record.state === 'string' ? record.state : undefined,
      input: record.input,
      output: record.output,
      errorText:
        typeof record.errorText === 'string' ? record.errorText : undefined,
    };
  }

  return null;
}

function ToolChip({
  toolName,
  state,
  input,
  output,
  errorText,
}: ToolPartInfo) {
  const meta = TOOL_META[toolName] ?? {
    active: 'Working on it',
    done: 'Step complete',
    icon: Sparkles,
  };
  const Icon = meta.icon;
  const running =
    !state ||
    state === 'input-streaming' ||
    state === 'input-available' ||
    state === 'approval-requested' ||
    state === 'approval-responded';
  const outputRecord =
    output && typeof output === 'object'
      ? (output as Record<string, unknown>)
      : null;
  const failed =
    state === 'output-error' ||
    state === 'output-denied' ||
    outputRecord?.success === false;
  const errorMessage =
    state === 'output-error'
      ? errorText
      : typeof outputRecord?.error === 'string'
        ? outputRecord.error
        : undefined;

  let label = running ? meta.active : meta.done;

  if (
    toolName === 'searchProducts' &&
    input &&
    typeof input === 'object' &&
    'query' in input &&
    typeof (input as { query?: unknown }).query === 'string'
  ) {
    const query = (input as { query: string }).query;
    label = running
      ? `Searching “${query}”`
      : failed
        ? `Search failed for “${query}”`
        : `Found products for “${query}”`;
  }

  if (failed) {
    label = errorMessage ?? 'Action failed';
  }

  return (
    <div
      title={errorMessage}
      className={`inline-flex max-w-full items-center gap-2 rounded-full border px-2.5 py-1.5 text-xs transition-colors ${
        failed
          ? 'border-red-200 bg-red-50 text-red-700'
          : running
            ? 'border-emerald-100 bg-emerald-50/70 text-emerald-700'
            : 'border-neutral-200 bg-neutral-50 text-neutral-600'
      }`}
    >
      {running ? (
        <LoaderCircle className="size-3.5 shrink-0 animate-spin" />
      ) : failed ? (
        <AlertCircle className="size-3.5 shrink-0" />
      ) : (
        <Check className="size-3.5 shrink-0 text-emerald-600" />
      )}
      <Icon className="size-3.5 shrink-0 opacity-70" />
      <span className="truncate">{label}</span>
    </div>
  );
}

export function ChatMessage({ message }: { message: AgentUIMessage }) {
  if (message.role === 'user') {
    const text = message.parts
      .map(getText)
      .filter((part): part is string => part !== null)
      .join('')
      .trim();

    return (
      <div className="animate-rise flex justify-end">
        <div className="max-w-[85%] rounded-2xl rounded-br-md bg-emerald-600 px-4 py-2.5 text-sm leading-6 whitespace-pre-wrap text-white shadow-sm">
          {text}
        </div>
      </div>
    );
  }

  const renderedParts = message.parts.map((part, index) => {
    const text = getText(part);

    if (text !== null) {
      if (!text.trim()) {
        return null;
      }

      return (
        <Markdown key={`${message.id}-text-${index}`} content={text} />
      );
    }

    const tool = getToolPartInfo(part);

    if (tool) {
      return (
        <div key={`${message.id}-tool-${index}`} className="py-0.5">
          <ToolChip {...tool} />
        </div>
      );
    }

    return null;
  });

  return (
    <div className="animate-rise flex gap-3">
      <span className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-xl bg-emerald-50 text-emerald-600">
        <Sparkles className="size-4" strokeWidth={2} />
      </span>
      <div className="min-w-0 flex-1 space-y-2 pt-0.5">{renderedParts}</div>
    </div>
  );
}
