'use client';

import { useEffect, useRef } from 'react';
import type { CityConfig } from '@/engine/types';
import '@/engine/city.css';

/**
 * Mounts the three.js city. The engine is loaded client-side only.
 * `fill="screen"` covers the window (public pages); `fill="parent"` fills its container (editor preview).
 */
export default function CityView({ config, fill = 'screen', preview = false }: { config: CityConfig; fill?: 'screen' | 'parent'; preview?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let handle: { destroy(): void } | null = null, cancelled = false;
    import('@/engine/city').then(({ mountCity }) => {
      if (cancelled || !ref.current) return;
      handle = mountCity(ref.current, config, { preview });
      (window as unknown as { __ashville?: unknown }).__ashville = handle;
    });
    return () => { cancelled = true; handle?.destroy(); };
  }, [config, preview]);
  return <div ref={ref} style={fill === 'screen' ? { position: 'fixed', inset: 0 } : { position: 'absolute', inset: 0 }} />;
}
