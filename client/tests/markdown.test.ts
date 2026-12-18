import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { parseInline, parseMarkdown, safeHref, safeImageSrc } from '../src/utils/markdown.js';

describe('safeHref', () => {
  test('allows web, email and on-site links', () => {
    for (const url of ['https://example.com/a?b=1', 'http://example.com', 'mailto:hi@example.com', '/shop', '#section']) {
      assert.equal(safeHref(url), url, url);
    }
  });
  test('refuses script, data and protocol-relative links', () => {
    for (const url of ['javascript:alert(1)', 'JaVaScRiPt:alert(1)', 'data:text/html,<b>x</b>', 'vbscript:x', '//evil.com', 'ftp://x']) {
      assert.equal(safeHref(url), null, url);
    }
  });
});

describe('safeImageSrc', () => {
  test('only https images', () => {
    assert.equal(safeImageSrc('https://cdn.example.com/a.jpg'), 'https://cdn.example.com/a.jpg');
    assert.equal(safeImageSrc('http://cdn.example.com/a.jpg'), null);
    assert.equal(safeImageSrc('data:image/png;base64,AAAA'), null);
  });
});

describe('parseInline', () => {
  test('reads bold, italic, code and links', () => {
    assert.deepEqual(parseInline('a **b** *c* `d` [e](/f)'), [
      { type: 'text', text: 'a ' },
      { type: 'strong', children: [{ type: 'text', text: 'b' }] },
      { type: 'text', text: ' ' },
      { type: 'em', children: [{ type: 'text', text: 'c' }] },
      { type: 'text', text: ' ' },
      { type: 'code', text: 'd' },
      { type: 'text', text: ' ' },
      { type: 'link', href: '/f', children: [{ type: 'text', text: 'e' }] },
    ]);
  });
  test('an unsafe link keeps its words but loses the link', () => {
    assert.deepEqual(parseInline('[click](javascript:alert(1)) now'), [
      { type: 'text', text: 'click' },
      { type: 'text', text: ' now' },
    ]);
  });
  test('a link with brackets in its address stays whole', () => {
    assert.deepEqual(parseInline('[wiki](https://en.wikipedia.org/wiki/Tea_(drink))'), [
      { type: 'link', href: 'https://en.wikipedia.org/wiki/Tea_(drink)', children: [{ type: 'text', text: 'wiki' }] },
    ]);
  });
  test('HTML stays as plain text', () => {
    assert.deepEqual(parseInline('<img src=x onerror=alert(1)>'), [{ type: 'text', text: '<img src=x onerror=alert(1)>' }]);
  });
  test('stars inside words are not italics', () => {
    assert.deepEqual(parseInline('2*3*4'), [{ type: 'text', text: '2*3*4' }]);
  });
});

describe('parseMarkdown', () => {
  test('builds headings, paragraphs, lists, quotes, rules and images', () => {
    const blocks = parseMarkdown([
      '# Title becomes h2',
      'First line',
      'joins the same paragraph.',
      '',
      '- one',
      '- two',
      '1. first',
      '2. second',
      '> quoted',
      '---',
      '![A lamp](https://cdn.example.com/lamp.jpg)',
    ].join('\n'));
    assert.deepEqual(blocks.map((b) => b.type), ['heading', 'paragraph', 'list', 'list', 'quote', 'rule', 'image']);
    assert.equal((blocks[0] as { level: number }).level, 2);
    assert.deepEqual(blocks[1], { type: 'paragraph', children: [{ type: 'text', text: 'First line joins the same paragraph.' }] });
    assert.equal((blocks[3] as { ordered: boolean }).ordered, true);
  });
  test('drops images that are not https', () => {
    assert.deepEqual(parseMarkdown('![x](http://cdn.example.com/a.jpg)'), []);
  });
  test('handles Windows line endings', () => {
    assert.equal(parseMarkdown('a\r\n\r\nb').length, 2);
  });
});
