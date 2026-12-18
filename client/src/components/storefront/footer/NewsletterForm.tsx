import React, { useId, useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, Loader2, Mail } from 'lucide-react';
import { newsletterErrorMessage, useSubscribe } from '../../../hooks/useNewsletter.js';

/** Footer newsletter sign-up (DS-56). Saves the email; sending newsletters comes later. */
export const NewsletterForm: React.FC = () => {
  const id = useId();
  const [email, setEmail] = useState('');
  const [website, setWebsite] = useState('');
  const [done, setDone] = useState<string | null>(null);
  const subscribe = useSubscribe();
  const error = subscribe.isError ? newsletterErrorMessage(subscribe.error) : null;

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setDone(await subscribe.mutateAsync({ email: email.trim(), website }));
      setEmail('');
    } catch {
      // Shown below the box from subscribe.error.
    }
  };

  if (done) {
    return (
      <p role="status" className="flex items-center justify-center gap-2 rounded-full bg-white px-6 py-4 text-sm font-semibold text-ink shadow-card">
        <CheckCircle2 className="h-5 w-5 text-primary-dark" /> {done}
      </p>
    );
  }

  return (
    <form onSubmit={onSubmit} noValidate>
      <div className="flex items-center gap-2 rounded-full border border-line bg-white py-1.5 pl-5 pr-1.5 shadow-card focus-within:border-primary">
        <Mail className="h-5 w-5 shrink-0 text-body" aria-hidden="true" />
        <label htmlFor={`${id}-email`} className="sr-only">Email address</label>
        <input
          id={`${id}-email`}
          type="email"
          inputMode="email"
          autoComplete="email"
          required
          value={email}
          onChange={(e) => { setEmail(e.target.value); if (subscribe.isError) subscribe.reset(); }}
          placeholder="Enter your email"
          aria-invalid={Boolean(error)}
          aria-describedby={error ? `${id}-error` : `${id}-note`}
          className="min-w-0 flex-1 bg-transparent py-2 text-sm text-ink placeholder:text-body/70 focus:outline-none"
        />
        <button
          type="submit"
          disabled={subscribe.isPending}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-primary px-5 py-2.5 text-sm font-semibold text-on-primary transition-colors hover:bg-primary-hover disabled:opacity-70"
        >
          {subscribe.isPending && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
          Subscribe
        </button>
      </div>
      {/* Bot trap: hidden from people and screen readers; scripts that fill every field get caught. */}
      <div aria-hidden="true" className="absolute -left-[9999px] h-px w-px overflow-hidden">
        <label htmlFor={`${id}-website`}>Website</label>
        <input id={`${id}-website`} name="website" tabIndex={-1} autoComplete="off" value={website} onChange={(e) => setWebsite(e.target.value)} />
      </div>
      {error ? (
        <p id={`${id}-error`} role="alert" className="mt-2 text-xs font-medium text-rose-700">{error}</p>
      ) : (
        <p id={`${id}-note`} className="mt-2 text-xs text-body">
          Unsubscribe any time. See our{' '}
          <Link to="/policies/privacy" className="font-semibold text-primary-dark underline-offset-2 hover:underline">Privacy Policy</Link>.
        </p>
      )}
    </form>
  );
};
