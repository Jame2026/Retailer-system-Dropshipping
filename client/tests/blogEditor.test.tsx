import React, { useState } from 'react';
import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { BlogEditorFields, type BlogDraft } from '../src/components/blog/admin/BlogEditorFields.js';
import { MarkdownContent } from '../src/components/blog/MarkdownContent.js';

const Harness: React.FC<{ initial?: Partial<BlogDraft> }> = ({ initial }) => {
  const [draft, setDraft] = useState<BlogDraft>({ title: '', slug: '', excerpt: '', content: '', coverAlt: '', ...initial });
  return (
    <MemoryRouter>
      <BlogEditorFields draft={draft} onChange={(p) => setDraft((d) => ({ ...d, ...p }))} slugHint="hint" />
    </MemoryRouter>
  );
};

describe('blog editor fields', () => {
  it('turns spaces in the URL into dashes as the admin types', async () => {
    render(<Harness />);
    const slug = screen.getByLabelText('URL');
    await userEvent.type(slug, 'My First Post');
    expect(slug).toHaveValue('my-first-post');
  });

  it('shows the post as shoppers will see it in Preview', async () => {
    render(<Harness initial={{ content: '## Hello\n\nSome **bold** text.' }} />);
    await userEvent.click(screen.getByRole('tab', { name: 'preview' }));
    expect(screen.getByRole('heading', { level: 2, name: 'Hello' })).toBeInTheDocument();
    expect(screen.getByText('bold').tagName).toBe('STRONG');
    await userEvent.click(screen.getByRole('tab', { name: 'write' }));
    expect(screen.getByLabelText('Post')).toHaveValue('## Hello\n\nSome **bold** text.');
  });

  it('marks a field that is over its limit', () => {
    render(<Harness initial={{ excerpt: 'x'.repeat(330) }} />);
    expect(screen.getByText('330/320')).toHaveClass('text-rose-600');
  });
});

describe('rendered post body', () => {
  it('never renders script links or raw HTML', () => {
    const { container } = render(
      <MemoryRouter>
        <MarkdownContent source={'[bad](javascript:alert(1)) <img src=x onerror="alert(1)"> [ok](https://example.com)'} />
      </MemoryRouter>,
    );
    expect(container.querySelector('img')).toBeNull();
    const links = [...container.querySelectorAll('a')];
    expect(links).toHaveLength(1);
    expect(links[0]).toHaveAttribute('href', 'https://example.com');
    expect(links[0]).toHaveAttribute('rel', 'noopener noreferrer nofollow');
    expect(container.textContent).toContain('<img src=x onerror="alert(1)">');
  });

  it('keeps on-site links inside the app', () => {
    render(<MemoryRouter><MarkdownContent source="See [shipping](/policies/shipping)." /></MemoryRouter>);
    const link = screen.getByRole('link', { name: 'shipping' });
    expect(link).toHaveAttribute('href', '/policies/shipping');
    expect(link).not.toHaveAttribute('target');
  });
});
