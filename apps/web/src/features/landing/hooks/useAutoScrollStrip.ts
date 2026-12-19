import { useEffect, useRef, useState } from "react";

const REDUCED_MOTION_QUERY = "(prefers-reduced-motion: reduce)";

function usePlaybackPreference() {
  const [isPaused, setIsPaused] = useState(() => window.matchMedia(REDUCED_MOTION_QUERY).matches);
  useEffect(() => {
    const preference = window.matchMedia(REDUCED_MOTION_QUERY);
    const sync = () => setIsPaused(preference.matches);
    preference.addEventListener("change", sync);
    return () => preference.removeEventListener("change", sync);
  }, []);
  return { isPaused, togglePlayback: () => setIsPaused(paused => !paused) };
}

export function useVideoPlayback(source: string) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const { isPaused, togglePlayback } = usePlaybackPreference();

  useEffect(() => {
    const video = videoRef.current;
    if (!video || isPaused) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry?.isIntersecting) return video.pause();
      void video.play().catch((error: unknown) => {
        if (error instanceof DOMException && ["AbortError", "NotAllowedError", "NotSupportedError"].includes(error.name)) return;
        reportError(error);
      });
    });
    observer.observe(video);
    return () => {
      observer.disconnect();
      video.pause();
    };
  }, [source, isPaused]);

  return { videoRef, isPaused, togglePlayback };
}
