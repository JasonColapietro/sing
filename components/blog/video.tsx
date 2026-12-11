"use client";

import { useState } from "react";
import type { BlogVideo } from "@/lib/blog/types";

/**
 * A click-to-load YouTube embed. The page ships only a paper poster (the
 * video's title, its channel and a play glyph) and a button;
 * the YouTube iframe (and its ~1MB of script and cookies) loads when the
 * reader asks for it, through youtube-nocookie.com. The link under the player
 * works without JavaScript.
 */
export function BlogVideoEmbed({ video }: { video: BlogVideo }) {
  const [playing, setPlaying] = useState(false);
  const watch = `https://www.youtube.com/watch?v=${video.youtubeId}`;
  return (
    <figure className="mt-8 overflow-hidden rounded-2xl border border-line bg-panel" data-video={video.youtubeId}>
      <div className="relative aspect-video bg-panel2">
        {playing ? (
          <iframe
            className="absolute inset-0 h-full w-full"
            src={`https://www.youtube-nocookie.com/embed/${video.youtubeId}?autoplay=1&rel=0`}
            title={video.title}
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
          />
        ) : (
          <button
            type="button"
            onClick={() => setPlaying(true)}
            className="group absolute inset-0 flex h-full w-full flex-col justify-between bg-panel2 p-5 text-left sm:p-6"
            aria-label={`Play video: ${video.title}`}
          >
            {/* A paper poster, not the third-party thumbnail: the guide's
                only imagery should read as the site's own. Nothing loads
                from YouTube until the reader asks for the video. */}
            <span className="font-mono text-label uppercase tracking-[0.14em] text-dim">
              Video · {video.channel}
            </span>
            <span className="max-w-[28ch] font-display text-2xl leading-tight text-ink sm:text-3xl">{video.title}</span>
            <span className="flex items-center gap-3 font-mono text-label uppercase tracking-[0.14em] text-mut">
              <span className="flex h-12 w-12 items-center justify-center rounded-full border border-line2 bg-panel text-ink transition-colors group-hover:border-ink">
                <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M8 5v14l11-7z" fill="currentColor" />
                </svg>
              </span>
              Play on YouTube
            </span>
          </button>
        )}
      </div>
      <figcaption className="border-t border-line px-4 py-3 text-sm leading-snug sm:px-5">
        <span className="block font-semibold text-ink">{video.title}</span>
        <span className="mt-0.5 block text-mut">
          {video.why}{" "}
          <a href={watch} className="underline underline-offset-2 hover:text-ink" rel="noopener">
            Watch on YouTube ({video.channel})
          </a>
        </span>
      </figcaption>
    </figure>
  );
}
