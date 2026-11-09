import { Wifi } from 'lucide-react';
import { useMemo } from 'react';
import { cn } from '@/lib/utils';
import { BACKDROP_EDGE } from './surface';

/**
 * 5 уникальных аватаров Шекара Квиз (Пограничная служба)
 */
export const SHEKARA_AVATARS = [
  { id: 'avatar-0', url: '/avatars/avatar-0.png', title: 'Портрет пограничника' },
  { id: 'avatar-1', url: '/avatars/avatar-1.png', title: 'Кинолог с овчаркой' },
  { id: 'avatar-2', url: '/avatars/avatar-2.png', title: 'Военный инженер' },
  { id: 'avatar-3', url: '/avatars/avatar-3.png', title: 'Офицер аэропорта' },
  { id: 'avatar-4', url: '/avatars/avatar-4.png', title: 'Цифровой контроль' },
] as const;

/**
 * Вычисляет индекс аватара (0..4) из сида или псевдонима игрока
 */
export function getAvatarIndex(seed?: string | null): number {
  if (!seed) return 0;
  const match = /^avatar-(\d+)$/.exec(seed.trim());
  if (match) {
    const idx = parseInt(match[1], 10);
    if (!isNaN(idx) && idx >= 0 && idx < SHEKARA_AVATARS.length) {
      return idx;
    }
  }
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash << 5) - hash + seed.charCodeAt(i);
    hash |= 0;
  }
  return Math.abs(hash) % SHEKARA_AVATARS.length;
}

export function getAvatarUrl(name?: string | null): string {
  const index = getAvatarIndex(name);
  return SHEKARA_AVATARS[index].url;
}

/**
 * Аватар игрока на основе тематических персонажей Shekara Quiz.
 * Отображается в лобби, рейтинге, подиуме и на телефоне игрока.
 */
export function Avatar({
  name,
  size = 40,
  ready = false,
  remote,
  className,
}: {
  name: string;
  /** Pixels, or any CSS length (`'1.75em'` to follow the surrounding text). */
  size?: number | string;
  /** Said ready (the lobby): a green ring, a white gap inside it for a green avatar. */
  ready?: boolean;
  /** Playing from elsewhere: a small badge, labelled with this text. */
  remote?: string;
  className?: string;
}) {
  const url = useMemo(() => getAvatarUrl(name), [name]);
  const face = (
    <span
      aria-hidden
      className={cn(
        'inline-block shrink-0 overflow-hidden rounded-full bg-muted',
        BACKDROP_EDGE,
        ready && 'ring-success ring-offset-background ring-[0.06em] ring-offset-[0.05em]',
        !remote && className,
      )}
      // 1em = its size: the ring and the badge are drawn in its proportions.
      style={
        remote ? { width: '1em', height: '1em' } : { width: '1em', height: '1em', fontSize: size }
      }
    >
      <img
        src={url}
        alt=""
        className="size-full object-cover select-none"
        draggable={false}
      />
    </span>
  );
  if (!remote) return face;
  return (
    <span className={cn('relative inline-flex shrink-0', className)} style={{ fontSize: size }}>
      {face}
      <span
        role="img"
        aria-label={remote}
        title={remote}
        className="bg-background text-muted-foreground absolute -right-[0.12em] -bottom-[0.12em] grid size-[0.45em] place-items-center rounded-full border"
      >
        <Wifi className="size-[0.3em]" aria-hidden />
      </span>
    </span>
  );
}
