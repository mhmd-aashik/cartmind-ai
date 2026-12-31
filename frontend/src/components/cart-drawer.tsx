'use client';

import { useEffect } from 'react';
import { CartPanel, type CartPanelProps } from '@/components/cart-panel';

interface CartDrawerProps extends CartPanelProps {
  open: boolean;
  onClose: () => void;
}

export function CartDrawer({ open, onClose, ...panelProps }: CartDrawerProps) {
  useEffect(() => {
    if (!open) {
      return;
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    const previousOverflow = document.body.style.overflow;

    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [open, onClose]);

  if (!open) {
    return null;
  }

  return (
    <div
      className="fixed inset-0 z-50 lg:hidden"
      role="dialog"
      aria-modal="true"
      aria-label="Shopping cart"
    >
      <button
        type="button"
        aria-label="Close cart"
        onClick={onClose}
        className="animate-fade absolute inset-0 bg-neutral-950/30 backdrop-blur-[1px]"
      />
      <div className="animate-slide-in-right absolute inset-y-0 right-0 flex w-full max-w-md flex-col border-l border-neutral-200 bg-white shadow-2xl">
        <CartPanel {...panelProps} onClose={onClose} />
      </div>
    </div>
  );
}
