'use client';

import { useEffect, useRef } from 'react';
import type { CityConfig } from '@/engine/types';
import '@/engine/city.css';

/** Mounts the three.js city into a full-size div. The engine is loaded client-side only. */
export default function CityView({ config }: { config: CityConfig }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let handle: { destroy(): void } | null = null, cancelled = false;
    import('@/engine/city').then(({ mountCity }) => {
      if (cancelled || !ref.current) return;
      const h = mountCity(ref.current, config);
      handle = h;
      (window as unknown as { __ashville?: unknown }).__ashville = h;
    });
    return () => { cancelled = true; handle?.destroy(); };
  }, [config]);
  return <div ref={ref} style={{ position: 'fixed', inset: 0 }} />;
}
