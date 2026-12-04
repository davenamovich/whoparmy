"use client";

import * as React from "react";
import { ExternalLink, Link2 } from "lucide-react";

export type PhoneContentType = "iframe" | "video" | "image" | "children";

export type DeviceColor = "titanium-dark" | "titanium-orange" | "titanium-silver";

export interface BeveledPhoneProps {
  /** Source URL for iframe/video/image content. Ignored for children content. */
  src?: string | undefined;
  /**
   * Inline HTML for contentType="iframe", used instead of `src` (sandboxed without
   * allow-same-origin). For hosts the page's own frame-ancestors would refuse.
   */
  srcDoc?: string | undefined;
  /** Content type to render inside the phone display. */
  contentType?: PhoneContentType | undefined;
  /** Title used for a11y labels. */
  title?: string | undefined;
  /** Optional description shown in the selector panel (not rendered here). */
  description?: string | undefined;
  /** Called when a video source fails to load (lets a carousel skip it). */
  onVideoFailed?: (() => void) | undefined;
  /** Whether this phone is the active/focused device. */
  active?: boolean | undefined;
  /** Selection handler. */
  onSelect?: () => void | undefined;
  /** Device chassis color. */
  deviceColor?: DeviceColor | undefined;
  /** Pixel width of the phone shell. Height derives from aspect ratio. */
  width?: number | undefined;
  /** Aspect ratio of the screen (width / height). Default 9 / 19.5 — modern smartphone. */
  aspectRatio?: number | undefined;
  /** Whether to lazily mount the iframe source. Iframes off-screen stay unloaded until activated. */
  lazy?: boolean | undefined;
  /** No sound: the iframe is not granted autoplay, so the page it plays cannot start audio on its own. */
  silent?: boolean | undefined;
  /** Children render as custom screen content (contentType="children"). */
  children?: React.ReactNode | undefined;
}

/**
 * The logical CSS viewport embedded web pages render at — a real phone's
 * width, so responsive breakpoints fire exactly as they would on the device.
 * The iframe is then CSS-scaled down to the glass (see --phone-scale).
 */
const PHONE_VIEWPORT_W = 390;
const PHONE_VIEWPORT_H = 844;

/**
 * BeveledPhone
 *
 * A premium smartphone showcase component with a multi-layer machined titanium
 * chassis, polished chamfer, dark inner bezel, and glass display. The screen
 * renders live iframe / video / image / children content, clipped to the
 * rounded glass corners.
 *
 * The bevel effect is achieved purely with layered CSS gradients, box-shadows,
 * pseudo-elements, and transforms — no WebGL, no large dependencies.
 */
export const BeveledPhone = React.forwardRef<HTMLDivElement, BeveledPhoneProps>(
  function BeveledPhone(props, ref) {
    const {
      src,
      srcDoc,
      contentType = "iframe",
      title = "Phone preview",
      active = false,
      onSelect,
      deviceColor = "titanium-dark",
      width = 280,
      aspectRatio = 9 / 19.5,
      lazy = true,
      silent = false,
      onVideoFailed,
      children,
    } = props;

    // Track loading state for iframe / video content.
    const [loadState, setLoadState] = React.useState<"loading" | "loaded" | "failed">(
      contentType === "children" || contentType === "image" ? "loaded" : "loading",
    );

    // Glass element — measured so embedded pages can be scaled to fit it.
    const glassRef = React.useRef<HTMLDivElement | null>(null);

    // Whether the iframe should actually be mounted (lazy until active or in view).
    const [shouldMount, setShouldMount] = React.useState(!lazy || active);

    // Honor prefers-reduced-motion: only animate entrance if motion is allowed.
    // We don't gate the loading logic on motion — content should load regardless.
    React.useEffect(() => {
      if (active) {
        setShouldMount(true);
      }
    }, [active]);

    // If the source changes, reset state and (if lazy) hold the iframe until active.
    React.useEffect(() => {
      if (contentType === "children" || contentType === "image") {
        setLoadState("loaded");
        return;
      }
      setLoadState("loading");
      if (!lazy) {
        setShouldMount(true);
      } else if (active) {
        setShouldMount(true);
      } else {
        setShouldMount(false);
      }
    }, [src, srcDoc, contentType, active, lazy]);

    const handleIframeLoad = React.useCallback(() => {
      setLoadState("loaded");
    }, []);

    const handleIframeError = React.useCallback(() => {
      setLoadState("failed");
    }, []);

    const handleVideoError = React.useCallback(() => {
      setLoadState("failed");
      onVideoFailed?.();
    }, [onVideoFailed]);

    const shellStyle: React.CSSProperties = {
      // CSS var consumed by .pr-phone-shell for width
      ["--phone-w" as never]: `${width}px`,
      // Aspect ratio drives the height (width / aspectRatio)
      aspectRatio: `${aspectRatio}`,
    };

    // Scale for embedded web pages: they render at a real 390x844 phone viewport
    // and are scaled to the glass's MEASURED box, so the layout matches a real
    // phone while still filling the screen edge to edge. Measuring beats deriving
    // from --phone-w because the shell has a 5px bezel the glass doesn't share.
    //
    // Scale is the MAX of both axes ("cover"), not width alone. The shell is
    // 9:19.5 but its fixed 5px bezel makes the glass a slightly taller ratio, so
    // a width-only scale left a visible empty strip along the bottom. Covering
    // trades ~2% of crop on the short axis for a screen with no dead band.
    const [viewportScale, setViewportScale] = React.useState(1);
    React.useEffect(() => {
      const el = glassRef.current;
      if (!el || typeof ResizeObserver === "undefined") return;
      const measure = () => {
        const w = el.clientWidth;
        const h = el.clientHeight;
        if (w > 0 && h > 0) {
          setViewportScale(Math.max(w / PHONE_VIEWPORT_W, h / PHONE_VIEWPORT_H));
        }
      };
      measure();
      const ro = new ResizeObserver(measure);
      ro.observe(el);
      return () => ro.disconnect();
    }, []);

    return (
      <div
        ref={ref}
        className="pr-phone-shell"
        data-device-color={deviceColor}
        data-active={active ? "true" : "false"}
        style={shellStyle}
        role="group"
        aria-label={`Beveled smartphone showing ${title}`}
        onClick={onSelect}
      >
        {/* Side buttons (volume + power) */}
        <span className="pr-phone-buttons" aria-hidden="true" />

        {/* Glass display */}
        <div className="pr-phone-glass" ref={glassRef}>
          {/* Notch / dynamic island */}
          <div className="pr-phone-notch" aria-hidden="true" />

          {/* Content layer */}
          {contentType === "iframe" && (
            <>
              <div className="pr-phone-content" data-state={loadState} aria-hidden="true" />
              {shouldMount && (src || srcDoc) && (
                <iframe
                  className="pr-phone-viewport"
                  {...(srcDoc ? { srcDoc } : { src })}
                  title={title}
                  loading={lazy ? "lazy" : "eager"}
                  referrerPolicy="no-referrer"
                  sandbox={
                    srcDoc
                      ? "allow-scripts allow-popups allow-forms allow-popups-to-escape-sandbox"
                      : "allow-scripts allow-same-origin allow-popups allow-forms allow-popups-to-escape-sandbox"
                  }
                  allow={
                    silent
                      ? "clipboard-read; clipboard-write; picture-in-picture"
                      : "autoplay; clipboard-read; clipboard-write; encrypted-media; picture-in-picture"
                  }
                  onLoad={handleIframeLoad}
                  onError={handleIframeError}
                  tabIndex={active ? 0 : -1}
                  style={{ ["--phone-scale" as never]: String(viewportScale) }}
                />
              )}
              {/* Not in front → no live page (and no sound): a labelled poster instead. */}
              {!shouldMount && (
                <div className="pr-phone-poster" aria-hidden="true">
                  <span className="pr-phone-poster-title">{title}</span>
                  <span className="pr-phone-poster-play">▶ TAP TO PLAY</span>
                </div>
              )}
              {loadState === "failed" && (
                <div className="pr-phone-fallback" role="alert">
                  <div className="pr-phone-fallback-icon">
                    <Link2 size={20} />
                  </div>
                  <p>This creation can&apos;t be previewed here.</p>
                  {src && (
                    <a
                      href={src}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={(e) => e.stopPropagation()}
                    >
                      OPEN CREATION <ExternalLink size={12} />
                    </a>
                  )}
                </div>
              )}
              {loadState === "loading" && shouldMount && (
                <div className="pr-phone-loading" data-hidden="false">
                  <span className="pr-phone-loading-dot" />
                  <span className="pr-phone-loading-label">Connecting</span>
                </div>
              )}
            </>
          )}

          {contentType === "video" && (
            <>
              <div className="pr-phone-content" data-state={loadState} aria-hidden="true" />
              {src && active && (
                <video
                  className="pr-mock-video"
                  src={src}
                  title={title}
                  playsInline
                  muted
                  loop
                  autoPlay
                  preload="auto"
                  onError={handleVideoError}
                  onLoadedData={handleIframeLoad}
                />
              )}
              {loadState === "failed" && (
                <div className="pr-phone-fallback" role="alert">
                  <div className="pr-phone-fallback-icon">
                    <Link2 size={20} />
                  </div>
                  <p>Video unavailable.</p>
                  {src && (
                    <a
                      href={src}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={(e) => e.stopPropagation()}
                    >
                      OPEN ORIGINAL <ExternalLink size={12} />
                    </a>
                  )}
                </div>
              )}
              {loadState === "loading" && (
                <div className="pr-phone-loading" data-hidden="false">
                  <span className="pr-phone-loading-dot" />
                  <span className="pr-phone-loading-label">Loading</span>
                </div>
              )}
            </>
          )}

          {contentType === "image" && (
            <>
              <div className="pr-phone-content" data-state="loaded" aria-hidden="true" />
              {src && (
                <img
                  className="pr-mock-image"
                  src={src}
                  alt={title}
                  loading={lazy ? "lazy" : "eager"}
                  referrerPolicy="no-referrer"
                  draggable={false}
                />
              )}
            </>
          )}

          {contentType === "children" && (
            <div className="pr-phone-content" data-state="loaded">
              {children}
            </div>
          )}

          {/* Subtle glass reflection overlay (already in CSS) */}
        </div>
      </div>
    );
  },
);
