'use client';

import {
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  ShoppingBasket,
  Sparkles,
} from 'lucide-react';

interface SidebarProps {
  collapsed: boolean;
  onToggleCollapse: () => void;
  onNewConversation: () => void;
}

export function Sidebar({
  collapsed,
  onToggleCollapse,
  onNewConversation,
}: SidebarProps) {
  return (
    <aside
      className={`hidden h-dvh shrink-0 flex-col border-r border-neutral-200 bg-white transition-[width,padding] duration-300 ease-out lg:flex ${
        collapsed ? 'w-[76px] px-3' : 'w-[252px] px-4'
      }`}
    >
      <div
        className={`flex h-16 items-center gap-2 ${
          collapsed ? 'justify-center' : 'justify-between'
        }`}
      >
        <div className="flex min-w-0 items-center gap-2.5">
          <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-emerald-600 text-white shadow-sm">
            <ShoppingBasket className="size-[18px]" strokeWidth={2} />
          </span>
          {!collapsed && (
            <span className="truncate text-[17px] font-semibold tracking-[-0.02em] text-neutral-950">
              CartMind
            </span>
          )}
        </div>

        {!collapsed && (
          <button
            type="button"
            onClick={onToggleCollapse}
            aria-label="Collapse sidebar"
            title="Collapse sidebar"
            className="grid size-8 shrink-0 place-items-center rounded-lg text-neutral-400 transition hover:bg-neutral-100 hover:text-neutral-700"
          >
            <PanelLeftClose className="size-4" />
          </button>
        )}
      </div>

      {collapsed && (
        <button
          type="button"
          onClick={onToggleCollapse}
          aria-label="Expand sidebar"
          title="Expand sidebar"
          className="mx-auto mt-2 grid size-9 place-items-center rounded-xl text-neutral-400 transition hover:bg-neutral-100 hover:text-neutral-700"
        >
          <PanelLeftOpen className="size-4" />
        </button>
      )}

      <button
        type="button"
        onClick={onNewConversation}
        title="New conversation"
        className={
          collapsed
            ? 'mx-auto mt-4 grid size-11 place-items-center rounded-xl bg-emerald-600 text-white transition hover:bg-emerald-700'
            : 'mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-3 py-2.5 text-sm font-medium text-white transition hover:bg-emerald-700'
        }
      >
        <Plus className="size-4" strokeWidth={2.2} />
        {!collapsed && <span>New conversation</span>}
      </button>

      <div className="mt-auto mb-3">
        {collapsed ? (
          <div className="grid place-items-center">
            <span
              title="Prices in AED"
              className="grid size-10 place-items-center rounded-xl bg-emerald-50 text-emerald-600"
            >
              <Sparkles className="size-4" />
            </span>
          </div>
        ) : (
          <div className="rounded-2xl border border-emerald-100 bg-emerald-50/70 p-3.5">
            <div className="flex items-center gap-2 text-xs font-medium text-emerald-800">
              <Sparkles className="size-3.5" />
              Smart grocery planning
            </div>
            <p className="mt-1.5 text-[11px] leading-5 text-emerald-900/70">
              Meal ideas, real products and a cart that stays in AED.
            </p>
          </div>
        )}
      </div>
    </aside>
  );
}
