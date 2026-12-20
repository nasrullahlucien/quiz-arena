import React from 'react';

export interface SurfaceCardProps extends React.HTMLAttributes<HTMLDivElement> {
  level?: 'surface' | 'elevated';
  padding?: 'none' | 'sm' | 'md' | 'lg';
}

const LEVEL_CLASSES = {
  surface: 'bg-[var(--bg-surface)] border-[var(--border-subtle)]',
  elevated: 'bg-[var(--bg-elevated)] border-[var(--border-strong)]',
};

const PADDING_CLASSES = {
  none: '',
  sm: 'p-3 sm:p-4',
  md: 'p-4 sm:p-5',
  lg: 'p-5 sm:p-6',
};

export function SurfaceCard({
  level = 'surface',
  padding = 'md',
  className = '',
  children,
  ...props
}: SurfaceCardProps) {
  return (
    <div
      className={[
        'qa-surface rounded-[12px] border transition-colors duration-150',
        LEVEL_CLASSES[level],
        PADDING_CLASSES[padding],
        className,
      ].join(' ')}
      {...props}
    >
      {children}
    </div>
  );
}
