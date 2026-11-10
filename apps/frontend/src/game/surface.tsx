import type { BackgroundStyle, SlideGradient, SlideTextTone } from '@quiz-dock/contracts';
import { type CSSProperties, type ReactNode, useEffect, useRef, useState } from 'react';
import type { SurfaceBackground } from './theme';
import { cn } from '@/lib/utils';

/** CSS for a generated gradient background. */
export function gradientCss(g: SlideGradient): string {
  return `linear-gradient(${g.angle}deg, ${g.colors.join(', ')})`;
}

/*
 * The author picks any background, so what sits on it follows two layers: text
 * laid on the background keeps the halo; every UI element (tile, list, field,
 * button, avatar) is opaque, has no halo and a two-tone edge — a light and a
 * dark hairline, one of the two always stands out. The classes below only take
 * effect inside a surface that has a background (`on-backdrop:`, index.css).
 */

/** Two-tone edge of a UI element laid on a background. */
export const BACKDROP_EDGE =
  'on-backdrop:ring-1 on-backdrop:ring-black/70 on-backdrop:ring-offset-1 on-backdrop:ring-offset-white/70';

/** The support UI sits on over a background: the local palette's panel, edged, no halo. */
export const BACKDROP_PANEL = `[text-shadow:none] on-backdrop:rounded-[0.75em] on-backdrop:bg-card on-backdrop:p-[0.75em] on-backdrop:text-card-foreground on-backdrop:shadow-lg on-backdrop:backdrop-blur-md ${BACKDROP_EDGE}`;

/** A picked answer, readable on any background: a white ring, then a black one. */
export const PICKED_RING = 'ring-2 ring-black ring-offset-3 ring-offset-white';

/**
 * Full-cover background for a slide, a question, or the quiz's theme: a picture, a
 * generated gradient or a plain colour, laid as its style says (docs/themes.md) — by
 * default a picture covers the screen, darkened or lightened to match the text tone.
 * The text tone sets the local palette of the subtree (`data-scheme`, index.css):
 * light text means a dark palette, and the other way round. Without a background the
 * surface is transparent and everything keeps the page colours.
 */
export function Surface({
  background,
  textTone,
  // The subtitle-like halo is the design default: only an explicit `false` removes it.
  textOutline = true,
  portraitFit = 'cover',
  className,
  contentClassName,
  backdrop,
  overlay,
  children,
}: {
  background: SurfaceBackground | null | undefined;
  textTone?: SlideTextTone;
  textOutline?: boolean;
  /** On tall portrait phones (`height > width`), `'banner'` uncrops widescreen backgrounds at top over blurred backdrop. */
  portraitFit?: 'cover' | 'banner';
  className?: string;
  /** Layout constraints for the inner content, when the page bounds its height. */
  contentClassName?: string;
  /** A layer drawn behind the content in place of an image — a slide's video (#125). */
  backdrop?: ReactNode;
  /** Drawn over everything, content included: the motion layer's fading background. */
  overlay?: ReactNode;
  children: ReactNode;
}) {
  const light = textTone !== 'dark';
  const has = Boolean(background) || Boolean(backdrop);
  const veil = <div className={cn('absolute inset-0', light ? 'bg-black/40' : 'bg-white/55')} />;
  const rootRef = useRef<HTMLDivElement>(null);
  const [imgRatio, setImgRatio] = useState(9 / 16);
  const [bannerTopPx, setBannerTopPx] = useState(0);
  const bgUrl = background && 'url' in background ? background.url : null;
  const bgMode = background && 'url' in background ? (background.style?.mode ?? 'cover') : null;

  useEffect(() => {
    setImgRatio(9 / 16);
  }, [bgUrl]);

  useEffect(() => {
    if (portraitFit !== 'banner' || !bgUrl || bgMode !== 'cover' || imgRatio >= 0.85) {
      setBannerTopPx(0);
      return;
    }
    const el = rootRef.current;
    if (!el) return;
    const measure = () => {
      const w = el.clientWidth;
      const h = el.clientHeight;
      setBannerTopPx(
        w > 0 && h > w * 1.15 ? Math.min(Math.round(w * imgRatio), Math.round(h * 0.45)) : 0,
      );
    };
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [portraitFit, bgUrl, bgMode, imgRatio]);

  return (
    <div
      ref={rootRef}
      data-scheme={has ? (light ? 'dark' : 'light') : undefined}
      className={cn(
        // `clip`, not `hidden`: no scroll container, so a sticky bar inside still sticks.
        'relative flex flex-col overflow-clip',
        has && 'text-foreground',
        has && textOutline && '[text-shadow:var(--qd-halo)]',
        className,
      )}
      style={background ? backgroundFill(background) : undefined}
    >
      {background && 'url' in background ? (
        <Picture
          url={background.url}
          style={background.style}
          veil={veil}
          bannerHeight={bannerTopPx}
          onImageRatio={(ratio) => setImgRatio(ratio)}
        />
      ) : backdrop ? (
        <>
          {backdrop}
          {veil}
        </>
      ) : null}
      <div
        className={cn('relative z-10 flex w-full flex-1 flex-col', contentClassName)}
        style={bannerTopPx > 0 ? { paddingTop: bannerTopPx } : undefined}
      >
        {children}
      </div>
      {overlay}
    </div>
  );
}

/** What a background paints on the surface itself: its gradient, else its base colour. */
export function backgroundFill(background: SurfaceBackground): CSSProperties {
  const color = background.style?.color;
  if ('gradient' in background) {
    return { backgroundImage: gradientCss(background.gradient), backgroundColor: color };
  }
  if ('color' in background) return { backgroundColor: background.color };
  return color ? { backgroundColor: color } : {};
}

/**
 * A background picture, laid by its mode: `cover` fills the screen under its veil,
 * `contain` shows it whole, `watermark` centres it, `pattern` tiles it. Sizes are in
 * the surface's short side (`cqmin`), right in portrait and landscape.
 */
function Picture({
  url,
  style,
  veil,
  bannerHeight = 0,
  onImageRatio,
}: {
  url: string;
  style: BackgroundStyle | undefined;
  veil: ReactNode;
  bannerHeight?: number;
  onImageRatio?: (ratio: number) => void;
}) {
  const mode = style?.mode ?? 'cover';
  const filter =
    [style?.grayscale ? 'grayscale(1)' : '', style?.blur ? `blur(${style.blur / 10}cqmin)` : '']
      .filter(Boolean)
      .join(' ') || undefined;
  const opacity = mode === 'cover' ? undefined : (style?.opacity ?? 1);
  const portraitBanner = bannerHeight > 0 && mode === 'cover';
  return (
    <div
      aria-hidden
      className={cn(
        'absolute inset-0 overflow-hidden [container-type:size]',
        portraitBanner && 'bg-neutral-950',
      )}
    >
      {mode === 'pattern' ? (
        <div
          className="absolute inset-0"
          style={{
            backgroundImage: `url("${url}")`,
            backgroundSize: `${style?.size ?? 20}cqmin`,
            backgroundRepeat: 'repeat',
            backgroundPosition: 'center',
            opacity,
            filter,
          }}
        />
      ) : portraitBanner ? (
        <>
          {/* Ambient blurred fill under the uncropped top banner on portrait screens. */}
          <img
            src={url}
            alt=""
            className="absolute inset-0 h-full w-full scale-110 object-cover blur-2xl brightness-[0.3]"
          />
          <img
            src={url}
            alt=""
            onLoad={(e) => {
              const { naturalWidth, naturalHeight } = e.currentTarget;
              if (naturalWidth > 0 && naturalHeight > 0) {
                onImageRatio?.(naturalHeight / naturalWidth);
              }
            }}
            className="absolute inset-x-0 top-0 w-full object-contain"
            style={{
              height: bannerHeight,
              filter,
              maskImage: 'linear-gradient(to bottom, black 84%, transparent 100%)',
              WebkitMaskImage: 'linear-gradient(to bottom, black 84%, transparent 100%)',
            }}
          />
        </>
      ) : (
        <img
          src={url}
          alt=""
          onLoad={(e) => {
            const { naturalWidth, naturalHeight } = e.currentTarget;
            if (naturalWidth > 0 && naturalHeight > 0) {
              onImageRatio?.(naturalHeight / naturalWidth);
            }
          }}
          className={cn(
            'absolute',
            mode === 'watermark'
              ? 'top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 object-contain'
              : 'inset-0 h-full w-full',
            mode === 'cover' ? 'object-cover' : 'object-contain',
          )}
          style={{
            opacity,
            filter,
            ...(mode === 'watermark'
              ? { width: `${style?.size ?? 40}cqmin`, height: `${style?.size ?? 40}cqmin` }
              : {}),
          }}
        />
      )}
      {mode !== 'cover' ? null : style?.veil ? (
        <div
          className="absolute inset-0"
          style={{ backgroundColor: style.veil.color, opacity: style.veil.opacity }}
        />
      ) : portraitBanner ? (
        <div
          className="absolute inset-x-0 bottom-0 bg-gradient-to-b from-transparent via-black/45 to-black/75"
          style={{ top: Math.max(0, bannerHeight - 28) }}
        />
      ) : (
        veil
      )}
    </div>
  );
}
