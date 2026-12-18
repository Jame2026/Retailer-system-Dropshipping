import React, { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Clock, Mail, RotateCcw, ShieldCheck, Truck } from 'lucide-react';
import { STORE_POLICY as P } from '../../config/storePolicy.js';
import { formatCurrency } from '../../utils/formatCurrency.js';
import { MARKET_NAMES } from '../../types/trending.types.js';

/**
 * About us (DS-55). Every claim here is something the site already does; the figures come from
 * STORE_POLICY and the trend ranking, so this page cannot promise more than the store delivers.
 * No founding year, team size or customer counts: add those only once they are real.
 */

const markets = Object.values(MARKET_NAMES);
/** $75 rather than $75.00; cents stay when there are any ($4.99). */
const money = (amount: number) => formatCurrency(amount).replace(/\.00$/, '');
const marketList = `${markets.slice(0, -1).join(', ')} and ${markets[markets.length - 1]}`;

const STEPS = [
  {
    title: 'We read the trends every morning',
    body: `Each day we rank products by what people in ${marketList} are searching for, how widely stores carry them, and whether they're held in a European warehouse.`,
  },
  {
    title: 'We stock only what our supplier can ship',
    body: `Every product comes from our fulfilment partner, ${P.fulfilmentPartner}. We check its stock again before each order is sent to them, and a person reviews any order that can't be filled.`,
  },
  {
    title: 'They pack it and send it straight to you',
    body: `We don't run a warehouse of our own. Your order is packed within ${P.processingTime} and shipped straight to you, so delivery takes a little longer than from a local shop.`,
  },
];

const PROMISES = [
  { icon: Clock, title: `${P.changeWindowHours} hours to change your mind`, body: 'Edit or cancel your order yourself before it goes to the supplier, at no cost.' },
  { icon: Truck, title: `Free shipping over ${money(P.freeShippingThreshold)}`, body: `Otherwise a flat ${money(P.standardShippingFee)}. We ship to ${P.shipsTo.length} countries.` },
  { icon: RotateCcw, title: `${P.returnWindowDays}-day returns`, body: `Open a return within ${P.returnWindowDays} days of delivery. Refunds land in ${P.refundProcessingTime}.` },
  { icon: ShieldCheck, title: 'The price you see is checked', body: 'Totals are recalculated on our server at checkout, so the amount you pay matches the cart.' },
];

export const AboutPage: React.FC = () => {
  useEffect(() => {
    document.title = `About us · ${P.storeName}`;
  }, []);

  return (
    <main className="flex-1 bg-surface">
      <section className="relative overflow-hidden bg-deep text-white">
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-[radial-gradient(55%_90%_at_90%_0%,rgb(var(--color-primary)/0.4),transparent_70%)]" />
        <div className="relative mx-auto w-full max-w-[1920px] px-4 py-20 sm:px-6 lg:px-10 lg:py-28 2xl:px-14">
          <p className="text-xs font-semibold uppercase tracking-[0.22em] text-accent">About {P.storeName}</p>
          <h1 className="mt-4 max-w-4xl font-display text-5xl leading-[1.04] sm:text-6xl lg:text-7xl">
            We find what Europe <span className="italic text-accent">wants</span>, then get it to your door.
          </h1>
          <p className="mt-6 max-w-2xl text-lg leading-relaxed text-white/75">
            We're an online store with one job: spotting the products people are choosing right now,
            and making them easy to buy.
          </p>
        </div>
      </section>

      <section aria-labelledby="how-heading" className="mx-auto w-full max-w-[1920px] px-4 py-20 sm:px-6 lg:px-10 2xl:px-14">
        <h2 id="how-heading" className="font-display text-4xl text-ink">How we work</h2>
        <ol className="mt-10 grid gap-10 md:grid-cols-3">
          {STEPS.map((step, i) => (
            <li key={step.title} className="border-t-2 border-primary pt-6">
              <span className="font-display text-5xl text-primary-dark">0{i + 1}</span>
              <h3 className="mt-3 text-xl font-bold text-ink">{step.title}</h3>
              <p className="mt-2 leading-relaxed text-body">{step.body}</p>
            </li>
          ))}
        </ol>
      </section>

      <section aria-labelledby="promise-heading" className="bg-white">
        <div className="mx-auto w-full max-w-[1920px] px-4 py-20 sm:px-6 lg:px-10 2xl:px-14">
          <h2 id="promise-heading" className="font-display text-4xl text-ink">What you can count on</h2>
          <ul className="mt-10 grid gap-6 sm:grid-cols-2 xl:grid-cols-4">
            {PROMISES.map(({ icon: Icon, title, body }) => (
              <li key={title} className="rounded-[var(--radius-panel)] bg-surface p-6">
                <Icon aria-hidden="true" className="h-7 w-7 text-primary-dark" strokeWidth={1.5} />
                <h3 className="mt-4 text-lg font-bold text-ink">{title}</h3>
                <p className="mt-1.5 text-[15px] leading-relaxed text-body">{body}</p>
              </li>
            ))}
          </ul>
          <p className="mt-8 text-sm text-body">
            Delivery times by country and the details are in our <Link to="/policies/shipping" className="font-semibold text-primary-dark underline underline-offset-2">shipping</Link> and{' '}
            <Link to="/policies/refunds" className="font-semibold text-primary-dark underline underline-offset-2">returns</Link> policies.
          </p>
        </div>
      </section>

      <section className="mx-auto grid w-full max-w-[1920px] gap-6 px-4 py-20 sm:px-6 lg:grid-cols-2 lg:px-10 2xl:px-14">
        <div className="rounded-[var(--radius-panel)] bg-deep p-8 text-white sm:p-10">
          <h2 className="font-display text-3xl">See today's ranking</h2>
          <p className="mt-2 text-white/70">The trending list is rebuilt every morning.</p>
          <Link to="/" className="mt-6 inline-flex items-center gap-2 rounded-full bg-primary px-6 py-3 text-sm font-semibold text-on-primary hover:bg-primary-hover">
            Shop trending <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
        <div className="rounded-[var(--radius-panel)] border border-line bg-white p-8 sm:p-10">
          <h2 className="font-display text-3xl text-ink">Talk to a person</h2>
          <p className="mt-2 text-body">Email is fastest. We aim to reply within {P.firstReplyTarget}.</p>
          <a href={`mailto:${P.supportEmail}`} className="mt-6 inline-flex items-center gap-2 rounded-full border border-ink/20 px-6 py-3 text-sm font-semibold text-ink hover:border-primary hover:bg-primary-tint">
            <Mail className="h-4 w-4" /> {P.supportEmail}
          </a>
        </div>
      </section>
    </main>
  );
};
