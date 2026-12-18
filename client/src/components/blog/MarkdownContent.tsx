import React, { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { parseMarkdown, type Block, type Inline } from '../../utils/markdown.js';

/** Renders a blog post body from parsed Markdown. Builds React elements only: no raw HTML. */

const renderInline = (nodes: Inline[]): React.ReactNode[] =>
  nodes.map((node, i) => {
    switch (node.type) {
      case 'text':
        return <React.Fragment key={i}>{node.text}</React.Fragment>;
      case 'strong':
        return <strong key={i} className="font-semibold text-ink">{renderInline(node.children)}</strong>;
      case 'em':
        return <em key={i}>{renderInline(node.children)}</em>;
      case 'code':
        return <code key={i} className="rounded bg-primary-tint px-1.5 py-0.5 font-mono text-[0.9em] text-ink">{node.text}</code>;
      case 'link': {
        const cls = 'font-medium text-primary-dark underline decoration-primary/40 underline-offset-2 hover:decoration-primary-dark';
        if (node.href.startsWith('/')) return <Link key={i} to={node.href} className={cls}>{renderInline(node.children)}</Link>;
        const external = /^https?:/i.test(node.href);
        return (
          <a key={i} href={node.href} className={cls} {...(external ? { target: '_blank', rel: 'noopener noreferrer nofollow' } : {})}>
            {renderInline(node.children)}
          </a>
        );
      }
      default:
        return null;
    }
  });

const HEADING_CLASS = {
  2: 'mt-10 font-display text-3xl leading-tight text-ink',
  3: 'mt-8 text-xl font-bold text-ink',
  4: 'mt-6 text-lg font-semibold text-ink',
} as const;

function renderBlock(block: Block, i: number): React.ReactNode {
  switch (block.type) {
    case 'heading': {
      const Tag = `h${block.level}` as 'h2' | 'h3' | 'h4';
      return <Tag key={i} className={HEADING_CLASS[block.level]}>{renderInline(block.children)}</Tag>;
    }
    case 'paragraph':
      return <p key={i}>{renderInline(block.children)}</p>;
    case 'list': {
      const Tag = block.ordered ? 'ol' : 'ul';
      return (
        <Tag key={i} className={`space-y-2 pl-6 ${block.ordered ? 'list-decimal' : 'list-disc'} marker:text-primary-dark`}>
          {block.items.map((item, j) => <li key={j} className="pl-1">{renderInline(item)}</li>)}
        </Tag>
      );
    }
    case 'quote':
      return (
        <blockquote key={i} className="border-l-4 border-primary bg-primary-tint/60 py-3 pl-5 pr-4 font-display text-xl italic leading-snug text-ink">
          {renderInline(block.children)}
        </blockquote>
      );
    case 'image':
      return (
        <figure key={i} className="my-8">
          <img src={block.src} alt={block.alt} loading="lazy" className="w-full rounded-2xl object-cover" />
          {block.alt && <figcaption className="mt-2 text-center text-sm text-body">{block.alt}</figcaption>}
        </figure>
      );
    case 'rule':
      return <hr key={i} className="my-10 border-line" />;
    default:
      return null;
  }
}

export const MarkdownContent: React.FC<{ source: string; className?: string }> = ({ source, className = '' }) => {
  const blocks = useMemo(() => parseMarkdown(source), [source]);
  return (
    <div className={`space-y-5 text-[17px] leading-[1.75] text-body-strong ${className}`}>
      {blocks.map(renderBlock)}
    </div>
  );
};
