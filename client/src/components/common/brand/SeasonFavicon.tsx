import { useEffect } from 'react';
import { createElement } from 'react';
import { BrandEmblem } from './BrandEmblem.js';
import { useLogoSeason } from '../../../hooks/useBrand.js';

/** Keeps the browser-tab icon in the current logo season (DS-57). Renders nothing itself. */
export function SeasonFavicon(): null {
  const season = useLogoSeason();
  useEffect(() => {
    let cancelled = false;
    // Loaded on demand so the server renderer stays out of the main bundle.
    void import('react-dom/server').then(({ renderToStaticMarkup }) => {
      if (cancelled) return;
      const svg = renderToStaticMarkup(createElement(BrandEmblem, { season }));
      const icon = document.querySelector<HTMLLinkElement>('link[rel="icon"]');
      if (!icon) return;
      icon.type = 'image/svg+xml';
      icon.href = `data:image/svg+xml,${encodeURIComponent(svg)}`;
    });
    return () => { cancelled = true; };
  }, [season]);
  return null;
}
