import type { Metadata } from 'next';
import CityView from '@/components/CityView';
import seed from '@seed/aswath.json';
import type { CityConfig } from '@/engine/types';

export const metadata: Metadata = { title: 'Welcome to Ashville' };

export default function Demo() {
  return <CityView config={seed as CityConfig} />;
}
