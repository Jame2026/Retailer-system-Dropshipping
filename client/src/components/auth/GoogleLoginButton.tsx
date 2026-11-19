import { createEffect, createSignal, onCleanup, type ParentComponent } from 'solid-js';
import { authService, AdminProfile } from '../../services/authService';
import { env } from '../../config/env';
declare global {
  interface Window {
    google?: {
      accounts?: {
        id?: {
          initialize: (config: {
            client_id: string;
            callback: (response: {
              credential: string;
            }) => void;
          }) => void;
          renderButton: (parent: HTMLElement, options: {
            theme?: string;
            size?: string;
            text?: string;
            width?: number;
            shape?: string;
            logo_alignment?: string;
          }) => void;
        };
      };
    };
  }
}
let gisPromise: Promise<void> | null = null;
function loadGis(): Promise<void> {
  if (window.google?.accounts?.id) return Promise.resolve();
  if (!gisPromise) {
    gisPromise = new Promise<void>((resolve, reject) => {
      const script = document.createElement('script');
      script.src = 'https://accounts.google.com/gsi/client';
      script.async = true;
      script.defer = true;
      script.onload = () => resolve();
      script.onerror = () => {
        gisPromise = null;
        reject(new Error('Could not load Google Sign-In'));
      };
      document.head.appendChild(script);
    });
  }
  return gisPromise;
}
export interface GoogleLoginButtonProps {
  onSession: (token: string, user: AdminProfile) => void;
  onError: (message: string) => void;
}
export const GoogleLoginButton: ParentComponent<GoogleLoginButtonProps> = props => {
  let buttonRef!: HTMLDivElement;
  let busy = false;
  const [scriptError, setScriptError] = createSignal('');
  createEffect(() => {
    if (!env.VITE_GOOGLE_CLIENT_ID) return;
    let cancelled = false;
    let lastWidth = 0;
    let observer: ResizeObserver | undefined;
    loadGis().then(() => {
      if (cancelled || !buttonRef || !window.google?.accounts?.id) return;
      window.google.accounts.id.initialize({
        client_id: env.VITE_GOOGLE_CLIENT_ID,
        callback: async ({
          credential
        }) => {
          if (busy) return;
          busy = true;
          try {
            const session = await authService.googleLogin(credential);
            props.onSession(session.token, session.user);
          } catch (err) {
            props.onError(err instanceof Error ? err.message : 'Google sign-in failed');
          } finally {
            busy = false;
          }
        }
      });
      const renderButton = () => {
        if (cancelled || !buttonRef) return;
        const width = Math.floor(buttonRef.getBoundingClientRect().width);
        if (!width || width === lastWidth) return;
        lastWidth = width;
        window.google?.accounts?.id?.renderButton(buttonRef, {
          theme: 'outline',
          size: 'large',
          text: 'continue_with',
          shape: 'rectangular',
          logo_alignment: 'center',
          width
        });
      };
      renderButton();
      observer = new ResizeObserver(renderButton);
      observer.observe(buttonRef);
    }).catch(() => {
      if (!cancelled) setScriptError('Google Sign-In could not load — check your connection.');
    });
    onCleanup(() => {
      cancelled = true;
      observer?.disconnect();
    });
  });
  if (!env.VITE_GOOGLE_CLIENT_ID) return null;
  return <div class="space-y-3 pt-1">
      <div class="flex items-center gap-3 text-[10px] font-semibold text-slate-400 uppercase tracking-widest">
        <div class="h-px flex-1 bg-slate-200" />
        <span>or continue with</span>
        <div class="h-px flex-1 bg-slate-200" />
      </div>
      {scriptError() ? <p class="text-xs text-rose-500 text-center">{scriptError()}</p> : <div ref={buttonRef} class="flex justify-center w-full min-h-[44px] rounded-full overflow-hidden bg-white" />}
    </div>;
};
export default GoogleLoginButton;
