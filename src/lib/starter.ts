/** The city a new user starts with: the full town, with placeholder content to replace. */
import type { CityConfig, Look } from '@/engine/types';

const LOOKS: Look[] = [
  { shirt: '#e76f51', pants: '#264653', skin: '#c68c5a', hair: '#2b1d14' },
  { shirt: '#8e7dbe', pants: '#3a3a48', skin: '#f1c9a5', hair: '#c9a15a', style: 'long' },
  { shirt: '#3d7dd8', pants: '#2f2f36', skin: '#8d5a3b', hair: '#1b1410', style: 'cap', hat: '#e9c46a' },
];

export function starterConfig(name: string, email = ''): CityConfig {
  const full = name.trim() || 'Your Name';
  const first = full.split(/\s+/)[0];
  return {
    version: 1,
    cityName: `${first}ville`.slice(0, 24),
    owner: { name: full, firstName: first, title: 'Your role', email },
    intro: {
      tagline: `${first}'s portfolio`,
      welcome: 'Welcome to my city. Every landmark holds a chapter of my work, and the locals have a few things to say about me.',
    },
    about: {
      kicker: 'Your role · Mayor', color: '#2a6a3a',
      intro: 'A two- or three-sentence summary of who you are and what you do best.',
      entries: [
        { title: 'At a glance', stats: [{ value: '5+', label: 'years of experience' }, { value: '3', label: 'industries' }] },
        { title: 'Get in touch', text: email || 'you@example.com', links: [{ label: 'LinkedIn', url: 'https://www.linkedin.com/' }] },
      ],
    },
    sections: [
      { id: 'career', name: 'Career Tower', kicker: 'Careers', shortName: 'Career', tagline: 'Careers', color: '#2f6fdb',
        intro: 'Every floor is a chapter of my work, newest at the top.',
        entries: [{ title: 'Your current role', meta: 'Company · City · 2024 – present', bullets: ['One thing you shipped and the result it had.', 'Another achievement, with a number if you have one.'] }] },
      { id: 'projects', name: 'The Workshop', kicker: 'Projects', shortName: 'Builds', tagline: 'Things I built', color: '#ef8a1f',
        intro: 'The things I have taken from a blank page to launch.',
        entries: [{ title: 'A project', meta: 'What it was · Year', text: 'What you built, why, and what happened.', tags: ['Tag one', 'Tag two'] }] },
      { id: 'education', name: 'The Academy', kicker: 'Education', shortName: 'Education', tagline: 'Education', color: '#d64545',
        intro: 'Where I learned.', entries: [{ title: 'Your degree', meta: 'University · Year' }] },
      { id: 'skills', name: 'Skills Forge', kicker: 'Skill sets', shortName: 'Skills', tagline: 'Skill sets', color: '#119e94',
        intro: 'The tools I reach for.', entries: [{ title: 'Core skills', tags: ['Skill one', 'Skill two', 'Skill three'] }] },
      { id: 'certs', name: 'Hall of Records', kicker: 'Certifications', shortName: 'Records', tagline: 'Certifications', color: '#c99512',
        intro: 'Credentials on record.', entries: [{ title: 'A certification', meta: 'Issuer · Year' }] },
      { id: 'theatre', name: 'Theatre', kicker: 'Life in pictures', shortName: 'Theatre', tagline: 'Life in pictures', color: '#9b3dd6',
        intro: 'Now showing: photos and videos from life outside work.', entries: [] },
    ],
    theatre: { marquee: 'Now showing: my life', media: [] },
    locals: LOOKS.map((look, i) => ({
      name: ['A teammate', 'A colleague', 'A friend'][i], role: 'Recommendation coming soon', look,
      lines: ['Hello! Welcome to town.', `I have a few words about working with ${first}. Check back soon.`],
    })),
    mailbox: { kicker: 'Get in touch', color: '#ff3ea5', intro: "Leave your name and email and I'll get back to you. Your note opens in your own email app, ready to send." },
  };
}
