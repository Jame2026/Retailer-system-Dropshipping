/**
 * A small Markdown reader for blog posts (DS-54). It returns plain data, never HTML, and the
 * renderer builds React elements from it, so a post cannot inject markup or script.
 *
 * Supported: ## / ### / #### headings (a single # is treated as ##, the page owns the h1),
 * paragraphs, - and 1. lists, > quotes, --- rules, ![alt](https://image) images,
 * **bold**, *italic*, `code` and [links](url).
 */

export type Inline =
  | { type: 'text'; text: string }
  | { type: 'strong'; children: Inline[] }
  | { type: 'em'; children: Inline[] }
  | { type: 'code'; text: string }
  | { type: 'link'; href: string; children: Inline[] };

export type Block =
  | { type: 'heading'; level: 2 | 3 | 4; children: Inline[] }
  | { type: 'paragraph'; children: Inline[] }
  | { type: 'list'; ordered: boolean; items: Inline[][] }
  | { type: 'quote'; children: Inline[] }
  | { type: 'image'; src: string; alt: string }
  | { type: 'rule' };

/** Links may go to http(s) sites, email, or a page on this site. Anything else becomes text. */
export function safeHref(raw: string): string | null {
  const url = raw.trim();
  if (/^https?:\/\/[^\s]+$/i.test(url)) return url;
  if (/^mailto:[^\s@]+@[^\s@]+$/i.test(url)) return url;
  if (/^\/(?!\/)[^\s]*$/.test(url) || /^#[\w-]*$/.test(url)) return url;
  return null;
}

/** Images must be https so a post never mixes insecure content or odd schemes into the page. */
export function safeImageSrc(raw: string): string | null {
  const url = raw.trim();
  return /^https:\/\/[^\s"'<>]+$/i.test(url) ? url : null;
}

const INLINE = /\*\*(.+?)\*\*|(?<![\w*])\*(?!\s)(.+?)(?<!\s)\*(?![\w*])|(?<!\w)_(?!\s)(.+?)(?<!\s)_(?!\w)|`([^`]+)`|\[([^\]]+)\]\(((?:[^()\s]|\([^()\s]*\))+)\)/;

export function parseInline(text: string): Inline[] {
  const out: Inline[] = [];
  let rest = text;
  while (rest) {
    const m = INLINE.exec(rest);
    if (!m) {
      out.push({ type: 'text', text: rest });
      break;
    }
    if (m.index > 0) out.push({ type: 'text', text: rest.slice(0, m.index) });
    const [whole, strong, star, under, code, linkText, linkUrl] = m;
    if (strong !== undefined) out.push({ type: 'strong', children: parseInline(strong) });
    else if (star !== undefined || under !== undefined) out.push({ type: 'em', children: parseInline(star ?? under ?? '') });
    else if (code !== undefined) out.push({ type: 'code', text: code });
    else {
      const href = safeHref(linkUrl ?? '');
      out.push(href ? { type: 'link', href, children: parseInline(linkText ?? '') } : { type: 'text', text: linkText ?? '' });
    }
    rest = rest.slice(m.index + whole.length);
  }
  return out;
}

const HEADING = /^(#{1,4})\s+(.+?)\s*#*$/;
const BULLET = /^\s*[-*+]\s+(.+)$/;
const NUMBERED = /^\s*\d+[.)]\s+(.+)$/;
const IMAGE = /^!\[([^\]]*)\]\(([^)\s]+)\)$/;

export function parseMarkdown(source: string): Block[] {
  const lines = source.replace(/\r\n?/g, '\n').split('\n');
  const blocks: Block[] = [];
  let i = 0;
  const isBlank = (line?: string) => line === undefined || line.trim() === '';
  const startsBlock = (line: string) =>
    HEADING.test(line) || BULLET.test(line) || NUMBERED.test(line) || line.startsWith('>') ||
    /^\s*(-{3,}|\*{3,})\s*$/.test(line) || IMAGE.test(line.trim());

  while (i < lines.length) {
    const line = lines[i];
    if (isBlank(line)) { i++; continue; }

    const heading = HEADING.exec(line);
    if (heading) {
      const level = Math.min(4, Math.max(2, heading[1].length)) as 2 | 3 | 4;
      blocks.push({ type: 'heading', level, children: parseInline(heading[2]) });
      i++;
      continue;
    }
    if (/^\s*(-{3,}|\*{3,})\s*$/.test(line)) { blocks.push({ type: 'rule' }); i++; continue; }

    const image = IMAGE.exec(line.trim());
    if (image) {
      const src = safeImageSrc(image[2]);
      if (src) blocks.push({ type: 'image', src, alt: image[1] });
      i++;
      continue;
    }

    const listMatch = BULLET.exec(line) ?? NUMBERED.exec(line);
    if (listMatch) {
      const ordered = !BULLET.test(line);
      const pattern = ordered ? NUMBERED : BULLET;
      const items: Inline[][] = [];
      while (i < lines.length && pattern.test(lines[i])) {
        items.push(parseInline((pattern.exec(lines[i]) as RegExpExecArray)[1]));
        i++;
      }
      blocks.push({ type: 'list', ordered, items });
      continue;
    }

    if (line.startsWith('>')) {
      const quote: string[] = [];
      while (i < lines.length && lines[i].startsWith('>')) quote.push(lines[i++].replace(/^>\s?/, ''));
      blocks.push({ type: 'quote', children: parseInline(quote.join(' ')) });
      continue;
    }

    const para: string[] = [];
    while (i < lines.length && !isBlank(lines[i]) && (para.length === 0 || !startsBlock(lines[i]))) para.push(lines[i++].trim());
    blocks.push({ type: 'paragraph', children: parseInline(para.join(' ')) });
  }
  return blocks;
}
