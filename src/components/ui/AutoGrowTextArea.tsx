'use client';

import { useLayoutEffect, useRef, useState } from 'react';
import { ChevronDownIcon } from '@heroicons/react/24/outline';
import { TextArea } from './FormField';

interface AutoGrowTextAreaProps extends React.ComponentPropsWithoutRef<'textarea'> {
  // Height bounds, in lines. `rows` sets the initial (server-rendered) height.
  minRows?: number;
  maxRows: number;
  // A bar under the field that lifts the cap for good. It appears only while
  // the text is taller than the cap, so short text costs no extra chrome.
  expandable?: boolean;
  expandLabel?: string;
  collapseLabel?: string;
}

// Grows with its content up to `maxRows`, then scrolls inside.
export function AutoGrowTextArea({
  minRows = 2,
  maxRows,
  expandable = false,
  expandLabel,
  collapseLabel,
  rows = minRows,
  ...props
}: AutoGrowTextAreaProps) {
  const ref = useRef<HTMLTextAreaElement>(null);
  const [expanded, setExpanded] = useState(false);
  const [overflowing, setOverflowing] = useState(false);
  const { onKeyDown, ...rest } = props;

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;

    const fit = () => {
      const styles = getComputedStyle(el);
      const fontSize = parseFloat(styles.fontSize) || 16;
      const lineHeight = parseFloat(styles.lineHeight) || fontSize * 1.5;
      const padding = parseFloat(styles.paddingTop) + parseFloat(styles.paddingBottom);
      const border = parseFloat(styles.borderTopWidth) + parseFloat(styles.borderBottomWidth);
      const min = lineHeight * minRows + padding + border;
      const cap = lineHeight * maxRows + padding + border;
      // Clear first: scrollHeight never reports less than the height already set.
      el.style.height = 'auto';
      const needed = el.scrollHeight + border;
      // Nothing left to hide — an expanded field has no reason to stay open.
      const over = needed > cap;
      setOverflowing(over);
      if (!over) setExpanded(false);
      const max = expanded ? Number.POSITIVE_INFINITY : cap;
      el.style.height = `${Math.min(Math.max(needed, min), max)}px`;
      el.style.overflowY = needed > max ? 'auto' : 'hidden';
    };

    fit();
    // Wrapping depends on width, so a resized pane needs a re-fit too. Height
    // changes come from `fit` itself, hence the width guard.
    let lastWidth = el.clientWidth;
    const observer = new ResizeObserver(() => {
      if (el.clientWidth === lastWidth) return;
      lastWidth = el.clientWidth;
      fit();
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, [props.value, minRows, maxRows, rows, expanded]);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    onKeyDown?.(e);
    if (e.key === 'Escape' && expanded) {
      e.stopPropagation();
      setExpanded(false);
    }
  };

  if (!expandable) {
    return <TextArea ref={ref} rows={rows} onKeyDown={handleKeyDown} {...rest} />;
  }

  return (
    <div className="overflow-hidden rounded-lg border border-border transition-colors focus-within:ring-2 focus-within:ring-accent/50">
      <TextArea ref={ref} frameless rows={rows} onKeyDown={handleKeyDown} {...rest} />
      {(expanded || overflowing) && (
        <button
          type="button"
          onClick={() => setExpanded((open) => !open)}
          aria-expanded={expanded}
          className="flex w-full items-center justify-center gap-1.5 border-t border-border bg-surface-secondary px-4 py-1.5 text-xs font-medium text-muted transition-colors hover:bg-border/40 hover:text-foreground"
        >
          <ChevronDownIcon
            className={`h-3.5 w-3.5 shrink-0 transition-transform ${expanded ? 'rotate-180' : ''}`}
          />
          {expanded ? collapseLabel : expandLabel}
        </button>
      )}
    </div>
  );
}
