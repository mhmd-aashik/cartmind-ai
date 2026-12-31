'use client';

import Image from 'next/image';
import { ArrowUpRight } from 'lucide-react';
import type { MealIdea } from '@/lib/types';

interface MealCardsProps {
  ideas: MealIdea[];
  onSelect: (prompt: string) => void;
  disabled?: boolean;
}

export function MealCards({ ideas, onSelect, disabled }: MealCardsProps) {
  return (
    <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
      {ideas.map((idea) => (
        <button
          key={idea.id}
          type="button"
          disabled={disabled}
          onClick={() => onSelect(idea.prompt)}
          className="group overflow-hidden rounded-2xl border border-neutral-200 bg-white text-left transition-all duration-300 hover:-translate-y-1 hover:border-emerald-200 hover:shadow-[0_12px_30px_rgba(0,0,0,0.07)] disabled:cursor-not-allowed disabled:opacity-60"
        >
          <div className="relative h-24 w-full overflow-hidden bg-neutral-100 sm:h-32">
            <Image
              src={idea.image}
              alt={idea.title}
              fill
              sizes="(max-width: 640px) 50vw, 25vw"
              className="object-cover transition-transform duration-500 group-hover:scale-[1.04]"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/35 via-black/0 to-transparent" />
          </div>

          <div className="p-3 sm:p-4">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="text-sm font-semibold text-neutral-900">
                  {idea.title}
                </p>
                <p className="mt-1 text-xs leading-5 text-neutral-500">
                  {idea.description}
                </p>
              </div>
              <span className="grid size-7 shrink-0 place-items-center rounded-full bg-neutral-50 text-neutral-400 transition-colors duration-200 group-hover:bg-emerald-50 group-hover:text-emerald-600">
                <ArrowUpRight className="size-3.5" strokeWidth={1.9} />
              </span>
            </div>
          </div>
        </button>
      ))}
    </div>
  );
}
