'use client';

import React, { useEffect, useRef } from 'react';
import { X } from 'lucide-react';

export interface DrawerDialogProps {
  open: boolean;
  onClose: () => void;
  title: string;
  side?: 'left' | 'right' | 'bottom';
  children: React.ReactNode;
}

export function DrawerDialog({
  open,
  onClose,
  title,
  side = 'right',
  children,
}: DrawerDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  const sheetPosition =
    side === 'left'
      ? 'mr-auto h-full w-[min(22rem,88dvw)] border-r'
      : side === 'bottom'
        ? 'mt-auto w-full max-h-[85dvh] rounded-t-[16px] border-t'
        : 'ml-auto h-full w-[min(26rem,88dvw)] border-l';

  return (
    <dialog
      ref={dialogRef}
      aria-label={title}
      className="qa-drawer"
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === dialogRef.current) {
          onClose();
        }
      }}
    >
      <div className="flex h-full w-full">
        <div
          className={[
            'flex flex-col bg-[var(--bg-surface)] border-[var(--border-subtle)] shadow-[var(--shadow-floating)]',
            sheetPosition,
          ].join(' ')}
        >
          <div className="flex items-center justify-between gap-3 border-b border-[var(--border-subtle)] px-4 py-3.5">
            <h2 className="text-base font-semibold text-[var(--text-primary)] truncate">
              {title}
            </h2>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="qa-focus inline-flex h-10 w-10 items-center justify-center rounded-[8px] text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)] cursor-pointer"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>
          <div className="flex-1 overflow-y-auto p-4">{children}</div>
        </div>
      </div>
    </dialog>
  );
}
