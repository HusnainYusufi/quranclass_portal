import type { ReactNode } from 'react';
import { sameOriginPath } from '@/lib/security/same-origin-path';

/**
 * A small, safe Markdown renderer for CMS posts: headings, paragraphs, lists,
 * quotes, rules, bold, italic, inline code and links. It builds React
 * elements (never raw HTML), and links keep to http(s), mailto and site paths.
 */

type Block =
  | { kind: 'heading'; level: 2 | 3 | 4; text: string }
  | { kind: 'paragraph'; text: string }
  | { kind: 'list'; ordered: boolean; items: string[] }
  | { kind: 'quote'; text: string }
  | { kind: 'rule' };

function parseBlocks(source: string): Block[] {
  const lines = source.replace(/\r\n?/g, '\n').split('\n');
  const blocks: Block[] = [];
  let paragraph: string[] = [];
  const flush = () => {
    if (paragraph.length > 0) blocks.push({ kind: 'paragraph', text: paragraph.join(' ') });
    paragraph = [];
  };
  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i]!.trimEnd();
    const trimmed = line.trim();
    if (!trimmed) {
      flush();
      continue;
    }
    const heading = /^(#{1,4})\s+(.*)$/.exec(trimmed);
    if (heading) {
      flush();
      const depth = heading[1]!.length;
      blocks.push({
        kind: 'heading',
        level: (depth <= 2 ? 2 : depth === 3 ? 3 : 4) as 2 | 3 | 4,
        text: heading[2]!,
      });
      continue;
    }
    if (/^(-{3,}|\*{3,}|_{3,})$/.test(trimmed)) {
      flush();
      blocks.push({ kind: 'rule' });
      continue;
    }
    if (trimmed.startsWith('>')) {
      flush();
      const quote: string[] = [];
      while (i < lines.length && lines[i]!.trim().startsWith('>')) {
        quote.push(lines[i]!.trim().replace(/^>\s?/, ''));
        i += 1;
      }
      i -= 1;
      blocks.push({ kind: 'quote', text: quote.join(' ') });
      continue;
    }
    const bullet = /^([-*+]|\d+[.)])\s+/;
    if (bullet.test(trimmed)) {
      flush();
      const ordered = /^\d/.test(trimmed);
      const items: string[] = [];
      while (i < lines.length && bullet.test(lines[i]!.trim())) {
        items.push(lines[i]!.trim().replace(bullet, ''));
        i += 1;
      }
      i -= 1;
      blocks.push({ kind: 'list', ordered, items });
      continue;
    }
    paragraph.push(trimmed);
  }
  flush();
  return blocks;
}

function safeHref(href: string): string | null {
  const value = href.trim();
  if (/^https?:\/\//i.test(value) || /^mailto:/i.test(value)) return value;
  return sameOriginPath(value);
}

const INLINE = /(`[^`]+`)|(\*\*[^*]+\*\*)|(\*[^*]+\*|_[^_]+_)|(\[[^\]]+\]\([^)\s]+\))/;

function inline(text: string, keyPrefix: string): ReactNode[] {
  const out: ReactNode[] = [];
  let rest = text;
  let index = 0;
  while (rest) {
    const match = INLINE.exec(rest);
    if (!match) {
      out.push(rest);
      break;
    }
    if (match.index > 0) out.push(rest.slice(0, match.index));
    const token = match[0];
    const key = `${keyPrefix}-${index}`;
    if (match[1]) {
      out.push(
        <code key={key} className="rounded bg-paper-sunken px-1 py-0.5 text-[0.9em]">
          {token.slice(1, -1)}
        </code>,
      );
    } else if (match[2]) {
      out.push(<strong key={key}>{inline(token.slice(2, -2), key)}</strong>);
    } else if (match[3]) {
      out.push(<em key={key}>{inline(token.slice(1, -1), key)}</em>);
    } else {
      const link = /^\[([^\]]+)\]\(([^)\s]+)\)$/.exec(token);
      const href = link ? safeHref(link[2]!) : null;
      if (link && href) {
        const external = /^https?:/i.test(href);
        out.push(
          <a
            key={key}
            href={href}
            className="text-green underline decoration-rule-strong underline-offset-4 hover:decoration-green"
            {...(external ? { rel: 'noopener noreferrer nofollow', target: '_blank' } : {})}
          >
            {link[1]}
          </a>,
        );
      } else {
        out.push(link ? link[1] : token);
      }
    }
    rest = rest.slice(match.index + token.length);
    index += 1;
  }
  return out;
}

export function Markdown({ source }: { source: string }) {
  const blocks = parseBlocks(source);
  return (
    <div className="space-y-md text-body-lg text-ink-2" dir="auto">
      {blocks.map((block, i) => {
        const key = `b${i}`;
        switch (block.kind) {
          case 'heading': {
            const Tag = `h${block.level}` as 'h2' | 'h3' | 'h4';
            return (
              <Tag
                key={key}
                className={
                  block.level === 2
                    ? 'pt-md headline text-h3 text-ink-1'
                    : 'pt-sm text-body-lg font-medium text-ink-1'
                }
              >
                {inline(block.text, key)}
              </Tag>
            );
          }
          case 'list': {
            const Tag = block.ordered ? 'ol' : 'ul';
            return (
              <Tag
                key={key}
                className={`space-y-xs ps-lg ${block.ordered ? 'list-decimal' : 'list-disc'} marker:text-gold`}
              >
                {block.items.map((item, j) => (
                  <li key={`${key}-${j}`}>{inline(item, `${key}-${j}`)}</li>
                ))}
              </Tag>
            );
          }
          case 'quote':
            return (
              <blockquote key={key} className="border-s-2 border-gold ps-md text-ink-1 italic">
                {inline(block.text, key)}
              </blockquote>
            );
          case 'rule':
            return <hr key={key} className="border-rule" />;
          default:
            return <p key={key}>{inline(block.text, key)}</p>;
        }
      })}
    </div>
  );
}
