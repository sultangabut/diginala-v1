import { useCallback, useEffect, useRef, useState } from 'react';

export interface RouteInfo {
  pathname: string;
  search: string;
  hash: string;
  params: URLSearchParams;
}

function readRoute(): RouteInfo {
  const pathname = window.location.pathname.replace(/\/+$/, '') || '/';
  const search = window.location.search;
  const hash = window.location.hash;
  return {
    pathname,
    search,
    hash,
    params: new URLSearchParams(search),
  };
}

export function isSafeInternalPath(path: string | null | undefined): path is string {
  if (!path) return false;
  return path.startsWith('/') && !path.startsWith('//') && !path.startsWith('/\\');
}

function getHistoryIdx(): number {
  const s = window.history.state;
  return s && typeof s === 'object' && typeof s.__diginalaIdx === 'number' ? s.__diginalaIdx : 0;
}

export function useRouter() {
  const [route, setRoute] = useState<RouteInfo>(readRoute);
  const currentIdxRef = useRef<number>(getHistoryIdx());

  useEffect(() => {
    if (!window.history.state || typeof window.history.state.__diginalaIdx !== 'number') {
      window.history.replaceState(
        { ...(window.history.state && typeof window.history.state === 'object' ? window.history.state : {}), __diginalaIdx: 0 },
        '',
        window.location.href,
      );
      currentIdxRef.current = 0;
    }

    const handlePop = () => {
      currentIdxRef.current = getHistoryIdx();
      setRoute(readRoute());
    };
    window.addEventListener('popstate', handlePop);
    window.addEventListener('hashchange', handlePop);
    return () => {
      window.removeEventListener('popstate', handlePop);
      window.removeEventListener('hashchange', handlePop);
    };
  }, []);

  const navigate = useCallback((to: string, options?: { replace?: boolean; scrollTop?: boolean }) => {
    const url = new URL(to, window.location.origin);
    const next = `${url.pathname}${url.search}${url.hash}`;
    const current = `${window.location.pathname}${window.location.search}${window.location.hash}`;
    if (next !== current) {
      if (options?.replace) {
        window.history.replaceState({ __diginalaIdx: currentIdxRef.current }, '', next);
      } else {
        const nextIdx = currentIdxRef.current + 1;
        window.history.pushState({ __diginalaIdx: nextIdx }, '', next);
        currentIdxRef.current = nextIdx;
      }
      setRoute(readRoute());
    }
    if (options?.scrollTop !== false) {
      if (url.hash) {
        const el = document.querySelector(url.hash);
        if (el) {
          el.scrollIntoView({ behavior: 'smooth' });
          return;
        }
      }
      window.scrollTo({ top: 0, behavior: 'auto' });
    }
  }, []);

  const goBack = useCallback(
    (fallback: string) => {
      if (currentIdxRef.current > 0) {
        window.history.back();
      } else {
        navigate(fallback, { replace: true });
      }
    },
    [navigate],
  );

  return { route, navigate, goBack };
}
