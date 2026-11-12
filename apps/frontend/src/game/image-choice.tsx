import { type PublicOption, TILE_RATIO } from '@quiz-dock/contracts';
import { Check, X, ZoomIn } from 'lucide-react';
import { type ReactNode, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ShapeIcon } from '@/components/shape-icon';
import { COLOR_BG, COLOR_FG, OPTION_BG_FALLBACK } from '@/lib/option-style';
import { useEscape } from '@/lib/shortcuts';
import { cn } from '@/lib/utils';
import { BACKDROP_EDGE } from './surface';

/**
 * An answer's colour and shape over a picture: a white shape in a square of the
 * answer's colour, both haloed so they read over any image. Sized by the text
 * around it (em), like every live element.
 */
export function ShapeBadge({
  color,
  shape,
  className,
  small = false,
}: {
  color: string;
  shape: string;
  className?: string;
  small?: boolean;
}) {
  return (
    <span
      aria-hidden
      className={cn(
        small
          ? 'inline-flex size-[1.3em] rounded-[0.25em]'
          : 'inline-flex size-[1.8em] rounded-[0.3em]',
        'shrink-0 items-center justify-center',
        COLOR_FG[color] ?? 'text-white',
        'shadow-[0_0_0_0.12em_rgb(255_255_255/0.9),0_0.1em_0.5em_rgb(0_0_0/0.55)]',
        COLOR_BG[color] ?? OPTION_BG_FALLBACK,
        className,
      )}
    >
      <ShapeIcon
        shape={shape}
        slot={color}
        className={small ? 'size-[0.85em]' : 'size-[1.1em] drop-shadow-[0_0_0.08em_rgb(0_0_0/0.7)]'}
      />
    </span>
  );
}

/** How a tile shows at the reveal: as it was, dimmed (a wrong one) or put forward (a right one). */
export type TileState = 'idle' | 'dim' | 'correct';

/**
 * One answer of an image choice: the picture cropped to the tile's fixed ratio
 * (`object-fit: cover`, what the room sees), framed in the answer's colour, its
 * shape badge in the corner. The same tile on the projection, the phones and the
 * editor's preview, so an answer never looks different from one to the other.
 */
export function ImageTile({
  src,
  alt,
  color,
  shape,
  state = 'idle',
  smallBadge = false,
  square = false,
  adaptivePortrait = false,
  compactFrame = false,
  className,
  children,
}: {
  /** The picture's URL; none yet (editor) leaves the tile empty, framed and badged. */
  src: string | null;
  alt: string;
  color: string;
  shape: string;
  state?: TileState;
  smallBadge?: boolean;
  /** Phone portrait grids (<= 4 choices): square 1:1 tiles give clearer portraits and balanced mobile screen fill. */
  square?: boolean;
  /** Phone width grids (> 4 choices): let portrait photos adopt a 4:5 frame instead of squeezing inside 4:3 dark bars. */
  adaptivePortrait?: boolean;
  /** Tighter coloured bezel on crowded phone grids so faces keep maximum width. */
  compactFrame?: boolean;
  className?: string;
  /** Laid over the picture, bottom right: a count, a tick. */
  children?: ReactNode;
}) {
  const imgRef = useRef<HTMLImageElement>(null);
  const [portrait, setPortrait] = useState(false);
  const syncAspect = (img: HTMLImageElement | null) => {
    if (!img || img.naturalWidth <= 0) return;
    setPortrait(img.naturalHeight > img.naturalWidth * 1.05);
  };
  useEffect(() => {
    setPortrait(false);
    const img = imgRef.current;
    if (img?.complete) syncAspect(img);
  }, [src]);
  return (
    <div
      data-color={color}
      data-correct={state === 'idle' ? undefined : String(state === 'correct')}
      className={cn(
        'qd-answer relative w-full overflow-hidden rounded-[0.5em] transition-[opacity,box-shadow,transform]',
        compactFrame ? 'p-[0.14em]' : 'p-[0.2em]',
        COLOR_BG[color] ?? OPTION_BG_FALLBACK,
        // Put forward whatever the page behind: a ring in the success colour, clear of the frame.
        state === 'correct'
          ? 'ring-success ring-offset-background ring-[0.25em] ring-offset-[0.2em]'
          : BACKDROP_EDGE,
        className,
      )}
      style={{
        aspectRatio: square ? 1 : portrait && adaptivePortrait ? 0.8 : TILE_RATIO,
      }}
    >
      <div
        className={cn(
          'relative size-full overflow-hidden rounded-[0.35em]',
          portrait ? 'bg-neutral-950/75' : 'bg-muted',
        )}
      >
        {src ? (
          <img
            ref={imgRef}
            src={src}
            alt={alt}
            onLoad={(e) => syncAspect(e.currentTarget)}
            className={cn('size-full', portrait ? 'object-contain' : 'object-cover')}
            draggable={false}
          />
        ) : null}
        {state === 'dim' ? <div aria-hidden className="absolute inset-0 bg-black/65" /> : null}
      </div>
      <ShapeBadge
        color={color}
        shape={shape}
        small={smallBadge}
        className={smallBadge ? 'absolute top-[0.3em] left-[0.3em]' : 'absolute top-[0.5em] left-[0.5em]'}
      />
      {children ? (
        <div className="absolute right-[0.4em] bottom-[0.4em] flex items-center gap-[0.3em]">
          {children}
        </div>
      ) : null}
    </div>
  );
}

/** What names an answer to whoever cannot see it: its text, else its picture's alt, else its colour. */
export const optionLabel = (o: Pick<PublicOption, 'text' | 'color' | 'media'>): string =>
  o.text || o.media?.alt || o.color;

/** Gap between tiles, in em (the grid's size is worked out with it). */
const GAP_EM = 0.6;

/** How many columns to use for `count` picture answers. */
export function imageGridColumns(count: number): number {
  if (count <= 4) return 2;
  if (count <= 6) return 3;
  if (count <= 8) return 4;
  if (count <= 10) return 5;
  if (count <= 12) return 4;
  return 5;
}

/**
 * Width of a grid of `count` pictures that fills its container without
 * overflowing it: the container's width, or the width its height allows —
 * rows of tiles at TILE_RATIO, the gaps between them included.
 */
export function screenFitWidth(count: number): string {
  const cols = imageGridColumns(count);
  const rows = Math.ceil(count / cols);
  const rowsHigh = `(100cqh - ${(rows - 1) * GAP_EM}em)`;
  return `min(100cqw, calc(${rowsHigh} * ${(cols * TILE_RATIO) / rows} + ${(cols - 1) * GAP_EM}em))`;
}

/**
 * The answers of an image choice, in a clean responsive grid (2 to 15 pictures).
 * `fit="screen"` (a projection, the big screen view) makes the grid as
 * large as the space it is given allows, in width and in height, without ever
 * overflowing it — the parent gives it a definite height (a flex item with
 * `min-h-0`). `fit="width"` (a phone, a preview) takes the width and lets the
 * page scroll.
 *
 * At the reveal, `correctIds` dims the wrong tiles and puts the right one(s)
 * forward; `counts` lays each answer's count on its tile.
 */
export function ImageChoiceGrid({
  options,
  fit = 'width',
  correctIds,
  counts,
  selectedIds,
  highlightIds,
  onPick,
  disabled,
  zoomable = false,
  className,
}: {
  options: PublicOption[];
  fit?: 'screen' | 'width';
  correctIds?: string[];
  counts?: Record<string, number>;
  /** The host's hint on the console: the right one(s) outlined, nothing dimmed (not a reveal). */
  highlightIds?: string[];
  selectedIds?: string[];
  onPick?: (optionId: string) => void;
  disabled?: boolean;
  /** Shows a corner zoom button on tiles so players on small phones can inspect faces full-screen. */
  zoomable?: boolean;
  className?: string;
}) {
  const [zoomed, setZoomed] = useState<PublicOption | null>(null);
  useEscape(() => setZoomed(null), zoomed !== null);
  const count = options.length;
  const cols = imageGridColumns(count);
  const width = screenFitWidth(count);
  const isMany = count > 6;
  const colClass =
    count <= 4
      ? 'grid-cols-2'
      : count <= 6
        ? 'grid-cols-2 sm:grid-cols-3'
        : count <= 12
          ? 'grid-cols-2 sm:grid-cols-4'
          : 'grid-cols-2 sm:grid-cols-5';

  const grid = (
    <ul
      className={cn('qd-answers grid', colClass, fit === 'width' && 'w-full')}
      data-layout="images"
      style={{
        gap: fit === 'width' && isMany ? '0.45em' : `${GAP_EM}em`,
        ...(fit === 'screen'
          ? { width, gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }
          : {}),
      }}
    >
      {options.map((o) => {
        const state: TileState = !correctIds
          ? 'idle'
          : correctIds.includes(o.id)
            ? 'correct'
            : 'dim';
        const picked = selectedIds?.includes(o.id) ?? false;
        const tile = (
          <ImageTile
            src={o.media?.url ?? null}
            alt={o.media?.alt ?? ''}
            color={o.color}
            shape={o.shape}
            state={state}
            smallBadge={isMany}
            square={fit === 'width' && count <= 4}
            adaptivePortrait={fit === 'width'}
            compactFrame={fit === 'width' && isMany}
            className={cn(
              picked &&
                'ring-primary ring-4 ring-offset-2 ring-offset-background shadow-lg scale-[1.02] z-10',
              highlightIds?.includes(o.id) &&
                'outline-success outline-[0.2em] outline-offset-[0.15em] outline',
            )}
          >
            {counts ? (
              <span className="rounded-full bg-black/75 px-[0.6em] py-[0.1em] text-[1.3em] font-bold text-white tabular-nums">
                {counts[o.id] ?? 0}
              </span>
            ) : null}
            {state === 'correct' ? (
              <span
                aria-hidden
                className="bg-success inline-flex size-[1.6em] items-center justify-center rounded-full text-[1.1em] text-white"
              >
                ✓
              </span>
            ) : picked ? (
              <span
                aria-hidden
                className="bg-primary text-primary-foreground inline-flex size-[1.5em] items-center justify-center rounded-full text-[1em] font-bold shadow-md ring-2 ring-background"
              >
                ✓
              </span>
            ) : null}
          </ImageTile>
        );
        return (
          <li key={o.id} className="relative">
            {onPick ? (
              <button
                type="button"
                disabled={disabled}
                aria-pressed={picked}
                aria-label={optionLabel(o)}
                onClick={() => onPick(o.id)}
                className={cn(
                  'block w-full rounded-[0.5em] transition',
                  !disabled && 'cursor-pointer hover:brightness-110 active:scale-[0.98]',
                )}
              >
                {tile}
              </button>
            ) : (
              tile
            )}
            {zoomable && o.media?.url ? (
              <button
                type="button"
                aria-label="Zoom"
                onClick={() => setZoomed(o)}
                className="absolute top-[0.35em] right-[0.35em] z-20 flex size-7 items-center justify-center rounded-full bg-black/65 text-white shadow ring-1 ring-white/25 backdrop-blur-sm transition hover:bg-black/85 active:scale-95"
              >
                <ZoomIn className="size-3.5" aria-hidden />
              </button>
            ) : null}
          </li>
        );
      })}
    </ul>
  );
  const zoomPicked = zoomed ? (selectedIds?.includes(zoomed.id) ?? false) : false;
  const zoomModal =
    zoomed && zoomed.media?.url
      ? createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-label={zoomed.media.alt ?? ''}
            onClick={() => setZoomed(null)}
            className="fixed inset-0 z-40 flex flex-col items-center justify-center gap-4 bg-black/90 p-4 outline-none"
          >
            <button
              type="button"
              aria-label="Close"
              onClick={() => setZoomed(null)}
              className="absolute top-4 right-4 flex size-10 items-center justify-center rounded-full bg-white/15 text-white transition hover:bg-white/25 active:scale-95"
            >
              <X className="size-5" aria-hidden />
            </button>
            <img
              src={zoomed.media.url}
              alt={zoomed.media.alt ?? ''}
              className="max-h-[76dvh] max-w-full cursor-zoom-out rounded-xl object-contain shadow-2xl"
            />
            {onPick && !disabled ? (
              <button
                type="button"
                aria-pressed={zoomPicked}
                onClick={(e) => {
                  e.stopPropagation();
                  onPick(zoomed.id);
                }}
                className={cn(
                  'flex items-center gap-2.5 rounded-full px-5 py-2.5 text-sm font-semibold text-white shadow-lg ring-2 transition active:scale-95',
                  zoomPicked
                    ? 'bg-primary ring-white'
                    : cn(COLOR_BG[zoomed.color] ?? OPTION_BG_FALLBACK, 'ring-white/60'),
                )}
              >
                <ShapeBadge color={zoomed.color} shape={zoomed.shape} small />
                <Check
                  className={cn('size-5 transition-opacity', zoomPicked ? 'opacity-100' : 'opacity-45')}
                  aria-hidden
                />
              </button>
            ) : null}
          </div>,
          document.body,
        )
      : null;
  if (fit === 'width') {
    return (
      <div className={cn('w-full p-1', className)}>
        {grid}
        {zoomModal}
      </div>
    );
  }
  return (
    <div
      className={cn('flex min-h-0 w-full items-center justify-center', className)}
      style={{ containerType: 'size' }}
    >
      {grid}
      {zoomModal}
    </div>
  );
}
