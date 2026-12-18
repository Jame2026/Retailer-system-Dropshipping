import React from 'react';
import { NavLink } from 'react-router-dom';
import { ChevronRight, Clock, Globe2, Mail, MessageCircle, Phone, RotateCcw, Timer, Truck } from 'lucide-react';
import { useCart } from '../../context/CartContext.js';
import { STORE_POLICY } from '../../config/storePolicy.js';
import { useStorefrontMeta } from '../../hooks/useStorefrontMeta.js';
import { Logo } from '../common/Logo.js';
import { NewsletterForm } from './footer/NewsletterForm.js';
import { FooterNotch, FooterRule } from './footer/FooterShapes.js';

const P = STORE_POLICY;

const ABOUT_LINKS = [
  { to: '/about', label: 'About us' },
  { to: '/blog', label: 'Blog' },
  { to: '/contact', label: 'Contact' },
  { to: '/policies/shipping', label: 'Shipping' },
  { to: '/policies/refunds', label: 'Returns & refunds' },
  { to: '/policies/terms', label: 'Terms & conditions' },
  { to: '/policies/privacy', label: 'Privacy policy' },
];

const ACCOUNT_LINKS = [
  { to: '/user?tab=profile', label: 'Your account' },
  { to: '/account/login', label: 'Sign in or register' },
  { to: '/user?tab=orders', label: 'Order status' },
  { to: '/user?tab=saved', label: 'Saved items' },
  { to: '/user?tab=buy-again', label: 'Buy again' },
];

const linkClass = 'group inline-flex items-center gap-1.5 text-white/70 transition-colors hover:text-accent';

const FooterLink: React.FC<{ to: string; children: React.ReactNode }> = ({ to, children }) => (
  <li>
    <NavLink to={to} className={linkClass}>
      <ChevronRight className="h-3.5 w-3.5 text-accent/70 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
      {children}
    </NavLink>
  </li>
);

const Column: React.FC<{ title: string; className?: string; children: React.ReactNode }> = ({ title, className = '', children }) => (
  <div className={className}>
    <h3 className="border-b border-white/10 pb-4 text-base font-semibold text-white">{title}</h3>
    <ul className="mt-5 space-y-3 text-sm">{children}</ul>
  </div>
);

const ContactItem: React.FC<{ icon: React.ElementType; children: React.ReactNode }> = ({ icon: Icon, children }) => (
  <li className="flex items-start gap-3">
    <span className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-full bg-white/[0.06] text-accent">
      <Icon className="h-4 w-4" aria-hidden="true" />
    </span>
    <span className="pt-1.5 leading-snug text-white/70">{children}</span>
  </li>
);

/** Store footer (DS-56): newsletter tab over a dark panel, in the store's warm black, gold and cream. */
export const StoreFooter: React.FC = () => {
  const { setIsCartOpen, totalItems } = useCart();
  const { data: storeMeta } = useStorefrontMeta();
  const categories = (storeMeta?.categories || []).filter((category) => !!category.id).slice(0, 6);
  const promises = [
    { icon: Truck, text: `Free shipping over $${P.freeShippingThreshold}` },
    { icon: RotateCcw, text: `${P.returnWindowDays}-day returns` },
    { icon: Timer, text: `${P.changeWindowHours}-hour change window` },
  ];

  return (
    <footer className="w-full bg-surface">
      <section aria-labelledby="newsletter-heading" className="px-4 pb-6 pt-16 text-center sm:pt-20">
        <p className="text-xs font-semibold uppercase tracking-[0.22em] text-primary-dark">The newsletter</p>
        <h2 id="newsletter-heading" className="mt-3 font-display text-3xl text-ink sm:text-4xl">
          Europe&rsquo;s top picks, in your inbox
        </h2>
        <p className="mx-auto mt-3 max-w-lg text-sm leading-relaxed text-body sm:text-base">
          New trending products and notes from the Journal, now and then. No spam.
        </p>
      </section>

      <div className="relative overflow-hidden bg-deep text-sm sm:rounded-t-[48px]">
        <FooterNotch />
        {/* Phones get a plain full-width tab; the curved notch needs room to read. */}
        <div className="relative z-10 mx-auto flex max-w-[1000px] items-center rounded-b-[32px] bg-surface px-4 pb-8 pt-2 sm:h-[150px] sm:rounded-none sm:bg-transparent sm:px-[9%] sm:pb-6 sm:pt-0">
          <div className="mx-auto w-full max-w-[540px] text-left">
            <NewsletterForm />
          </div>
        </div>

        <div className="mx-auto grid max-w-[1920px] grid-cols-2 gap-x-6 gap-y-12 px-4 pb-12 pt-12 sm:gap-x-8 sm:px-6 lg:grid-cols-12 lg:px-10 2xl:px-14">
          <div className="col-span-2 lg:col-span-3">
            <Logo size="md" variant="horizontal" mode="storefront" inverted />
            <p className="mt-6 font-display text-xl italic text-accent">Europe&rsquo;s trending picks, checked daily.</p>
            <p className="mt-3 max-w-sm leading-relaxed text-white/70">
              Every day we rank what shoppers across Europe are buying, then ship it to your door with tracking.
            </p>
            <ul className="mt-6 flex flex-wrap gap-2">
              {promises.map(({ icon: Icon, text }) => (
                <li key={text} className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.04] px-3 py-1.5 text-xs text-white/80">
                  <Icon className="h-3.5 w-3.5 text-accent" aria-hidden="true" /> {text}
                </li>
              ))}
            </ul>
          </div>

          <Column title="About" className="lg:col-span-2">
            {ABOUT_LINKS.map((l) => <FooterLink key={l.to} to={l.to}>{l.label}</FooterLink>)}
          </Column>

          <Column title="My account" className="lg:col-span-2">
            {ACCOUNT_LINKS.map((l) => <FooterLink key={l.to} to={l.to}>{l.label}</FooterLink>)}
            <li>
              <button type="button" onClick={() => setIsCartOpen(true)} className={linkClass}>
                <ChevronRight className="h-3.5 w-3.5 text-accent/70 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
                Cart ({totalItems})
              </button>
            </li>
          </Column>

          <Column title="Categories" className="col-span-2 sm:col-span-1 lg:col-span-2">
            {categories.map((category) => (
              <FooterLink key={category.id} to={`/shop?category=${encodeURIComponent(category.id!)}`}>{category.name}</FooterLink>
            ))}
            <FooterLink to="/shop">All products</FooterLink>
          </Column>

          <Column title="Contact information" className="col-span-2 sm:col-span-1 lg:col-span-3">
            <ContactItem icon={Mail}>
              <a href={`mailto:${P.supportEmail}`} className="break-all transition-colors hover:text-accent">{P.supportEmail}</a>
            </ContactItem>
            {!P.supportPhone.isPlaceholder && (
              <ContactItem icon={Phone}>
                <a href={`tel:${P.supportPhone.value.replace(/[^\d+]/g, '')}`} className="transition-colors hover:text-accent">{P.supportPhone.value}</a>
              </ContactItem>
            )}
            <ContactItem icon={Clock}>{P.supportHours.value}</ContactItem>
            <ContactItem icon={MessageCircle}>We reply within {P.firstReplyTarget}</ContactItem>
            <ContactItem icon={Globe2}>
              <NavLink to="/policies/shipping" className="transition-colors hover:text-accent">
                Ships to {P.shipsTo.length} countries
              </NavLink>
            </ContactItem>
          </Column>
        </div>

        <div className="mx-auto max-w-[1920px] px-4 pb-8 sm:px-6 lg:px-10 2xl:px-14">
          <FooterRule>
            <p className="text-xs text-white/80 sm:text-sm">© {new Date().getFullYear()} {P.storeName}. All rights reserved.</p>
          </FooterRule>
          <p className="mt-4 text-center text-xs text-white/45">
            Real payment processing is not enabled yet. Demo checkout is for local development only.
          </p>
        </div>
      </div>
    </footer>
  );
};
