'use client';

import Image from 'next/image';
import { Pause, Play } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

type Props = { src: string; mobileSrc?: string; poster: string };

/**
 * Full-bleed hero video: starts by itself, muted and looping.
 * - The poster paints first, so the hero never flashes empty.
 * - The video carries the same poster and is visible from the start, so browsers count the hero as painted
 *   when the poster appears, not seconds later when the first video frame arrives.
 * - Visitors who ask for reduced motion or data saving get the still image and can press play.
 * - It pauses while off screen to save battery.
 */
export function VideoBackground({ src, mobileSrc, poster }: Props) {
  const video = useRef<HTMLVideoElement>(null);
  const stoppedByVisitor = useRef(false);
  const [playing, setPlaying] = useState(false);
  const [started, setStarted] = useState(false); // stays true once a frame is on screen, so pausing holds that frame
  const [unavailable, setUnavailable] = useState(false);

  function start() {
    const element = video.current;
    if (!element) return;
    if (!element.src) {
      const small = window.matchMedia('(max-width: 800px)').matches;
      element.src = small && mobileSrc ? mobileSrc : src;
    }
    element.muted = true; // React does not write the muted attribute, and browsers block autoplay without it
    element.play().catch(() => setPlaying(false));
  }

  useEffect(() => {
    const element = video.current;
    if (!element) return;
    const connection = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches || connection?.saveData) {
      stoppedByVisitor.current = true;
    }
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) element.pause();
      else if (!stoppedByVisitor.current) start();
    }, { threshold: 0.1 });
    observer.observe(element);
    return () => observer.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [src, mobileSrc]);

  function toggle() {
    stoppedByVisitor.current = playing;
    if (playing) video.current?.pause();
    else start();
  }

  return (
    <figure className="hero-media">
      <div className="hero-media-visual">
        <Image src={poster} alt="" fill priority unoptimized sizes="100vw" />
        <video ref={video} className={`hero-video${started ? ' is-playing' : ''}`} poster={poster} muted loop playsInline preload="none" aria-hidden="true"
          onPlaying={() => { setPlaying(true); setStarted(true); }} onPause={() => setPlaying(false)} onError={() => { setPlaying(false); setStarted(false); setUnavailable(true); }} />
      </div>
      {!unavailable && (
        <figcaption className="site-width">
          <span>Illustration, not market data</span>
          <button type="button" onClick={toggle} aria-label={playing ? 'Pause background video' : 'Play background video'}>
            {playing ? <Pause size={16} /> : <Play size={16} />}
          </button>
        </figcaption>
      )}
    </figure>
  );
}
