'use client';

import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { Play } from 'lucide-react';

type WalkthroughVideoProps = {
  src: string;
  poster: string;
  captions?: string;
};

type Stage = 'poster' | 'playing' | 'failed';

/** The whole walkthrough section. Nothing is requested for the video until the visitor presses play. */
export function WalkthroughVideo({ src, poster, captions }: WalkthroughVideoProps) {
  const headingId = useId();
  const [stage, setStage] = useState<Stage>('poster');
  const [attempt, setAttempt] = useState(0);
  const [posterFailed, setPosterFailed] = useState(false);
  const [captionsFailed, setCaptionsFailed] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);
  const retryRef = useRef<HTMLButtonElement>(null);

  // The poster can fail before React is listening, so its error event is missed. Check once it is on the page.
  const checkPoster = useCallback((image: HTMLImageElement | null) => {
    if (image?.complete && image.naturalWidth === 0) setPosterFailed(true);
  }, []);

  useEffect(() => {
    if (stage === 'playing') {
      const video = videoRef.current;
      if (!video) return;
      video.focus();
      // Some browsers do not let a video take focus until it has a tabindex. Zero keeps it reachable with Tab.
      if (document.activeElement !== video) {
        video.tabIndex = 0;
        video.focus();
      }
    }
    // Removing the video drops focus to the page, so hand it to the retry button.
    if (stage === 'failed' && document.activeElement === document.body) {
      retryRef.current?.focus({ preventScroll: true });
    }
  }, [stage, attempt]);

  // A captions file that cannot be loaded reports the error on the track only, and React does not listen there.
  useEffect(() => {
    if (stage !== 'playing') return;
    const track = videoRef.current?.querySelector('track');
    if (!track) return;
    const reportFailure = () => setCaptionsFailed(true);
    track.addEventListener('error', reportFailure);
    return () => track.removeEventListener('error', reportFailure);
  }, [stage, attempt]);

  if (!src) return null;

  const play = () => setStage('playing');
  const fail = () => setStage('failed');
  const retry = () => {
    setCaptionsFailed(false);
    setAttempt((count) => count + 1);
    setStage('playing');
  };

  // data-reveal has an empty value on purpose: written bare, React renders "true", which reveal.tsx reads as already shown.
  return (
    <section
      className="site-width home-section walkthrough"
      id="walkthrough"
      data-reveal=""
      aria-labelledby={headingId}
    >
      <div className="section-intro">
        <h2 id={headingId}>Watch the walkthrough</h2>
        <p>
          A short tour of the workspace: the company list, a Shariah screening result and where
          each figure comes from.
        </p>
      </div>

      <div className="walkthrough-frame" data-stage={stage}>
        {stage === 'poster' && (
          <>
            {!posterFailed && (
              // eslint-disable-next-line @next/next/no-img-element -- a plain image, as the poster may be on another host
              <img
                ref={checkPoster}
                className="walkthrough-poster"
                src={poster}
                alt=""
                loading="lazy"
                decoding="async"
                onError={() => setPosterFailed(true)}
              />
            )}
            <button
              type="button"
              className="walkthrough-play"
              aria-label="Play the walkthrough video"
              onClick={play}
            >
              <Play size={30} fill="currentColor" aria-hidden="true" />
            </button>
          </>
        )}

        {stage === 'playing' && (
          <video
            key={attempt}
            ref={videoRef}
            className="walkthrough-video"
            aria-label="Walkthrough video"
            controls
            autoPlay
            playsInline
            preload="auto"
            poster={poster}
            onError={fail}
          >
            {/* A source that cannot be loaded reports the error here, not on the video. */}
            <source src={src} onError={fail} />
            {captions && <track kind="captions" src={captions} srcLang="en" label="English" default />}
          </video>
        )}

        {stage === 'failed' && (
          <div className="walkthrough-problem">
            <p role="alert">The video did not load.</p>
            <button ref={retryRef} type="button" className="walkthrough-retry" onClick={retry}>
              Try again
            </button>
          </div>
        )}
      </div>

      {captions && (
        <p className="walkthrough-note">
          {captionsFailed && stage === 'playing'
            ? 'The captions did not load.'
            : 'Captions are available in the player.'}
        </p>
      )}
    </section>
  );
}
