import { useEffect, type RefObject } from 'react';

export function useCartDrawerFocusTrap(
  isCartOpen: boolean,
  handleClose: () => void,
  panelRef: RefObject<HTMLDivElement | null>
) {
  useEffect(() => {
    if (!isCartOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    // Make the rest of the storefront genuinely inert while the modal is open.
    const overlay = panelRef.current?.parentElement;
    const background = overlay?.parentElement;
    const opener = document.activeElement as HTMLElement | null;
    const inertSiblings = Array.from(background?.children ?? [])
      .filter((element): element is HTMLElement => element instanceof HTMLElement && element !== overlay)
      .map((element) => ({ element, wasInert: element.inert }));
    inertSiblings.forEach(({ element }) => { element.inert = true; });

    // aria-modal tells a screen reader the rest of the page is inert, so focus has to
    // actually behave that way: move it in, keep Tab inside, and hand it back on close.
    const focusables = () =>
      Array.from(
        panelRef.current?.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
        ) ?? []
      ).filter((el) => el.offsetParent !== null);

    focusables()[0]?.focus();

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        handleClose();
        return;
      }
      if (e.key !== 'Tab') return;
      const items = focusables();
      if (items.length === 0) return;
      const first = items[0];
      const last = items[items.length - 1];
      const active = document.activeElement as HTMLElement | null;
      if (e.shiftKey && (active === first || !panelRef.current?.contains(active))) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && active === last) {
        e.preventDefault();
        first.focus();
      }
    };

    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      inertSiblings.forEach(({ element, wasInert }) => { element.inert = wasInert; });
      window.removeEventListener('keydown', onKey);
      opener?.focus?.();
    };
  }, [isCartOpen, handleClose]);
}
