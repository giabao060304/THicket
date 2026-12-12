'use client';

import { useState } from 'react';
import { safeImage, type Team } from '@/lib/ticketing';

const hanoiLogo = '/teams/ha-noi-fc.jpg';

const clubLogos = new Map([
  ['thanh hoa', '/teams/thanh-hoa-fc.webp'],
  ['dong a thanh hoa', '/teams/thanh-hoa-fc.webp'],
  ['ha noi', hanoiLogo],
  ['hanoi', hanoiLogo],
]);

function clubName(name: string) {
  return name
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .replace(/đ/g, 'd')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .replace(/^(?:clb|cau lac bo)(?: bong da)? /, '')
    .replace(/ (?:fc|football club)$/, '');
}

export function Crest({ team, home = false }: { team: Team; home?: boolean }) {
  const [failedSources, setFailedSources] = useState<string[]>([]);
  const logo = safeImage(team.logoUrl);
  const bundled = clubLogos.get(clubName(team.name));
  const candidates = logo?.startsWith('/api/') ? [logo, bundled] : [bundled, logo];
  const src = [...candidates, clubLogos.get(clubName(team.shortName ?? ''))]
    .find((candidate) => candidate && !failedSources.includes(candidate));
  const code = team.code.slice(0, 3);

  return <div className={'crest ' + (home ? 'crest-home' : 'crest-away crest-' + code.toLowerCase())} aria-hidden="true">
    {src ? <img className={src === hanoiLogo ? 'crest-image-hanoi' : undefined} src={src} alt="" onError={() => setFailedSources((sources) => [...sources, src])} /> :
      <div className="crest-inner"><span className="crest-star">✦</span><strong>{code}</strong><span className="crest-base" /></div>}
  </div>;
}
