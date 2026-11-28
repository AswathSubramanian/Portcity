/**
 * CityConfig: everything a city renders from. The engine never reads anything else
 * for content, so the editor (phase 2) only has to produce one of these.
 *
 * All strings here are untrusted user content. The engine sets them with textContent
 * or draws them on a canvas, and only accepts https:// links (see safeUrl).
 */

export type SectionId = 'career' | 'projects' | 'education' | 'skills' | 'certs' | 'theatre';

export interface Stat { value: string; label: string }
export interface Link { label: string; url: string }

/** One card in a building's drawer. Every field is optional. */
export interface Entry {
  title?: string;
  meta?: string;
  text?: string;
  stats?: Stat[];
  bullets?: string[];
  tags?: string[];
  links?: Link[];
}

export interface Section {
  id: SectionId;
  /** Shown on the building's neon sign, the drawer title and the area toast. */
  name: string;
  /** Short line under the name, e.g. "Careers". */
  kicker: string;
  /** Label on the phone's home screen, e.g. "Career". */
  shortName: string;
  /** Label in the intro card's list, e.g. "0→1 builds". */
  tagline: string;
  /** Accent colour, #rrggbb. */
  color: string;
  intro: string;
  entries: Entry[];
}

export interface MediaItem {
  type: 'photo' | 'video';
  src: string;
  poster?: string;
  caption?: string;
}

export interface Look {
  shirt: string;
  pants: string;
  skin: string;
  hair: string;
  style?: 'short' | 'long' | 'cap' | 'bun';
  hat?: string;
  shades?: boolean;
}

/** A townsperson who gives a recommendation. Up to 7 fit in the current town plan. */
export interface Local {
  name: string;
  role?: string;
  link?: string;
  lines: string[];
  look: Look;
}

export interface CityConfig {
  version: 1;
  /** Name on the intro logo, the HUD and the rooftop sign. */
  cityName: string;
  owner: {
    name: string;
    /** Used in "Hi {firstName}," at the top of contact notes. */
    firstName: string;
    title: string;
    email?: string;
  };
  intro: {
    /** HUD subtitle, e.g. "Aswath's portfolio". */
    tagline: string;
    welcome: string;
  };
  about: {
    kicker: string;
    color: string;
    intro: string;
    entries: Entry[];
  };
  /** Always six, in SectionId order; the town plan places them. */
  sections: Section[];
  theatre: {
    marquee: string;
    media: MediaItem[];
  };
  locals: Local[];
  mailbox: {
    kicker: string;
    color: string;
    intro: string;
  };
}
