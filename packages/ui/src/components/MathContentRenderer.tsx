'use client';

import React, { useMemo } from 'react';
import katex from 'katex';

export interface MathContentRendererProps {
  content: string;
  className?: string;
}

interface Segment {
  type: 'text' | 'inline' | 'display';
  value: string;
}

/**
 * Splits plain text + LaTeX delimiters:
 * - Display math: $$...$$
 * - Inline math: $...$
 * Renders safely via KaTeX with trust: false (no raw HTML execution).
 */
function parseMathSegments(input: string): Segment[] {
  const segments: Segment[] = [];
  const regex = /(\$\$[\s\S]+?\$\$|\$(?!\$)(?:\\.|[^$\\])+\$)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = regex.exec(input)) !== null) {
    if (match.index > lastIndex) {
      segments.push({
        type: 'text',
        value: input.slice(lastIndex, match.index),
      });
    }

    const token = match[0];
    if (token.startsWith('$$') && token.endsWith('$$')) {
      segments.push({
        type: 'display',
        value: token.slice(2, -2).trim(),
      });
    } else {
      segments.push({
        type: 'inline',
        value: token.slice(1, -1).trim(),
      });
    }
    lastIndex = regex.lastIndex;
  }

  if (lastIndex < input.length) {
    segments.push({
      type: 'text',
      value: input.slice(lastIndex),
    });
  }

  return segments;
}

export function MathContentRenderer({
  content,
  className = '',
}: MathContentRendererProps) {
  const rendered = useMemo(() => {
    const segments = parseMathSegments(content);
    return segments.map((seg, idx) => {
      if (seg.type === 'text') {
        return { key: idx, isHtml: false, text: seg.value };
      }
      const html = katex.renderToString(seg.value, {
        displayMode: seg.type === 'display',
        throwOnError: false,
        strict: false,
        trust: false,
      });
      return {
        key: idx,
        isHtml: true,
        isDisplay: seg.type === 'display',
        html,
      };
    });
  }, [content]);

  return (
    <span className={`qa-math break-words ${className}`}>
      {rendered.map((item) =>
        item.isHtml ? (
          item.isDisplay ? (
            <span
              key={item.key}
              className="block"
              dangerouslySetInnerHTML={{ __html: item.html ?? '' }}
            />
          ) : (
            <span
              key={item.key}
              dangerouslySetInnerHTML={{ __html: item.html ?? '' }}
            />
          )
        ) : (
          <React.Fragment key={item.key}>{item.text}</React.Fragment>
        ),
      )}
    </span>
  );
}
