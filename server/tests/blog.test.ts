import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import type { BlogPost } from '@prisma/client';
import {
  parseCoverDataUrl,
  readingMinutes,
  slugify,
  toAdminListItem,
  toAdminPost,
  toPublicListItem,
  toPublicPost,
  uploadedCoverPath,
} from '../utils/blogView.js';
import { createBlogPostSchema, updateBlogPostSchema } from '../validators/blog.validator.js';

const PNG = 'data:image/png;base64,iVBORw0KGgo=';

const post = (over: Partial<BlogPost> = {}): BlogPost => ({
  id: '0b6f1f9e-2d0c-4c55-9a77-1c1f0d1f0a11',
  slug: 'hello-world',
  title: 'Hello world',
  excerpt: 'A short summary of the post.',
  content: 'word '.repeat(440),
  coverData: PNG,
  coverSrc: '/api/blog/posts/0b6f1f9e-2d0c-4c55-9a77-1c1f0d1f0a11/cover?v=1',
  coverAlt: 'A cover',
  status: 'PUBLISHED',
  publishedAt: new Date('2026-12-01T10:00:00Z'),
  authorId: 'admin-1',
  authorName: 'Jane',
  createdAt: new Date('2026-11-30T10:00:00Z'),
  updatedAt: new Date('2026-12-01T10:00:00Z'),
  ...over,
});

const valid = { title: 'Our first post', excerpt: 'What this post is about.', content: 'Some useful text for shoppers.' };

describe('slugify', () => {
  test('lowercases, strips accents and joins words with single dashes', () => {
    assert.equal(slugify('  Hello, Wörld! Crème brûlée 2027 '), 'hello-world-creme-brulee-2027');
  });
  test('joins words across apostrophes', () => {
    assert.equal(slugify("How we pick Europe's trending products"), 'how-we-pick-europes-trending-products');
    assert.equal(slugify('Europe’s best'), 'europes-best');
  });
  test('returns empty when nothing usable is left', () => {
    assert.equal(slugify('!!! ???'), '');
  });
  test('caps the length without a trailing dash', () => {
    const slug = slugify('word '.repeat(40));
    assert.ok(slug.length <= 80);
    assert.ok(!slug.endsWith('-'));
  });
});

describe('blog post validation', () => {
  test('accepts a minimal draft and defaults to DRAFT', () => {
    assert.equal(createBlogPostSchema.parse(valid).status, 'DRAFT');
  });
  test('accepts an uploaded raster cover or an https link', () => {
    assert.ok(createBlogPostSchema.safeParse({ ...valid, coverImage: PNG }).success);
    assert.ok(createBlogPostSchema.safeParse({ ...valid, coverImage: 'https://cdn.example.com/a.jpg' }).success);
  });
  test('refuses SVG, http and javascript covers', () => {
    for (const coverImage of ['data:image/svg+xml;base64,PHN2Zz4=', 'http://example.com/a.jpg', 'javascript:alert(1)']) {
      assert.equal(createBlogPostSchema.safeParse({ ...valid, coverImage }).success, false, coverImage);
    }
  });
  test('refuses a cover that is too large', () => {
    const huge = `data:image/png;base64,${'A'.repeat(900_000)}`;
    assert.equal(createBlogPostSchema.safeParse({ ...valid, coverImage: huge }).success, false);
  });
  test('refuses slugs with spaces, slashes or double dashes', () => {
    for (const slug of ['has space', '../admin', 'a--b', '-lead']) {
      assert.equal(createBlogPostSchema.safeParse({ ...valid, slug }).success, false, slug);
    }
  });
  test('an update may change one field only', () => {
    assert.deepEqual(updateBlogPostSchema.parse({ status: 'PUBLISHED' }), { status: 'PUBLISHED' });
  });
});

describe('public post view', () => {
  test('exposes only reader fields: no id, status, author id or image bytes', () => {
    const view = toPublicPost(post());
    assert.deepEqual(Object.keys(view).sort(), [
      'authorName', 'content', 'coverAlt', 'coverUrl', 'excerpt', 'publishedAt', 'readingMinutes', 'slug', 'title',
    ]);
    assert.ok(!JSON.stringify(view).includes('base64'));
  });
  test('list items leave out the body', () => {
    assert.equal('content' in toPublicListItem(post()), false);
  });
  test('estimates reading time, at least one minute', () => {
    assert.equal(toPublicPost(post()).readingMinutes, 2);
    assert.equal(readingMinutes('short'), 1);
  });
});

describe('admin post view', () => {
  test('never includes the uploaded bytes', () => {
    assert.ok(!JSON.stringify(toAdminPost(post())).includes('base64'));
    assert.equal('content' in toAdminListItem(post()), false);
  });
});

describe('cover images', () => {
  test('parses an uploaded image into its type and bytes', () => {
    const parsed = parseCoverDataUrl(PNG);
    assert.equal(parsed?.mime, 'image/png');
    assert.ok(parsed?.bytes.length);
  });
  test('ignores anything that is not an allowed upload', () => {
    assert.equal(parseCoverDataUrl('https://cdn.example.com/a.jpg'), null);
    assert.equal(parseCoverDataUrl('data:image/svg+xml;base64,PHN2Zz4='), null);
    assert.equal(parseCoverDataUrl(null), null);
  });
  test('upload paths carry a version for caching', () => {
    assert.equal(uploadedCoverPath('abc', 42), '/api/blog/posts/abc/cover?v=42');
  });
});
