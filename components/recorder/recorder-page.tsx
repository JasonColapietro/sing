"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  Button,
  Card,
  EmptyState,
  LinkButton,
  MicGate,
  PageShell,
  Pill,
  SectionLabel,
} from "@/components/ui";
import { useWavDownloads } from "./use-wav-downloads";
import { recorderShortcut } from "./shortcuts";
import { createPlaybackRecovery } from "./playback-recovery";
import { createPlaybackSeek } from "./playback-seek";
import { useTakeAnalysis } from "./use-take-analysis";
import { audioNow, getAudioContext } from "@/lib/audio/context";
import { MIC_ENDED_MESSAGE, openMic } from "@/lib/audio/mic";
import { focusIfDropped } from "@/lib/audio/mic-focus";
import { useIdleMicRelease } from "@/lib/audio/use-idle-mic-release";
import { AudioSetup } from "@/components/audio/audio-setup";
import { MicAlert } from "@/components/mic-alert";
import { clickAt, createToneGroup, type ToneGroup } from "@/lib/audio/synth";
import { useIsPro } from "@/lib/pro";
import { logSession, type Achievement } from "@/lib/progress";
import { openTakesStore, type TakeRecord } from "./db";
import { computePeaks, decodeTakeBlob, type Peaks } from "./wav";
import { IconPause, IconPlay, IconRecordDot, IconStar, IconStop } from "./icons";
import { LiveWaveform, PeaksWaveform } from "./waveforms";
import { TakeRow } from "./take-row";
import { AbPitchOverlay, TakePitchPanel } from "./pitch-analysis";
import { AccountSavePrompt } from "@/components/account/save-prompt";
import { prepaintMarker, useHydrated } from "@/components/prepaint";
import { LockedPanel, ProChip } from "@/components/pro/ui";
import { TakeSample } from "@/components/pro/take-sample";
import { FigureFrame, WaveformFigure } from "@/components/figures";
import { createRecorderMic, createTakeMutations, RECORDING_MIN_LOG_SEC, soundHeard, startRecorder, takeLogSeconds } from "./runtime";
import { NO_SOUND_TITLE } from "@/components/practice/silent-session";

// 5 minute take limit. The page subtitle says so ("takes of up to five
// minutes"), and it and the meta description call the free recorder "no
// daily limit", not unlimited in length: change them with it
// (components/recorder/recorder-copy.test.ts).
const MAX_SEC = 300;
const COUNT_IN_BEAT = 0.5; // seconds per count-in click

type MicState = "idle" | "requesting" | "ready" | "blocked";
type RecPhase = "idle" | "countin" | "recording" | "saving";

function cn(...parts: Array<string | false | null | undefined>) {
  return parts.filter(Boolean).join(" ");
}

function fmtClock(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

function fmtBytes(n: number): string {
  if (n >= 1e9) return `${(n / 1e9).toFixed(1)} GB`;
  if (n >= 1e6) return `${(n / 1e6).toFixed(1)} MB`;
  if (n >= 1e3) return `${(n / 1e3).toFixed(0)} KB`;
  return `${Math.round(n)} B`;
}

function makeId(): string {
  return typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.floor(Math.random() * 1e9)}`;
}

function nextTakeName(takes: TakeRecord[]): string {
  let maxN = 0;
  for (const t of takes) {
    const m = /^Take (\d+)/.exec(t.name);
    if (m) maxN = Math.max(maxN, Number(m[1]));
  }
  const date = new Date().toLocaleDateString("en-US", { month: "short", day: "numeric" });
  return `Take ${maxN + 1} · ${date}`;
}

function extForMime(mime: string): string {
  if (mime.includes("webm")) return "webm";
  if (mime.includes("ogg")) return "ogg";
  if (mime.includes("mp4")) return "m4a";
  if (mime.includes("wav")) return "wav";
  return "audio";
}

function safeFileName(name: string): string {
  return name.replace(/[^\w\- ]+/g, "").trim().replace(/\s+/g, "-") || "take";
}

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 4000);
}

function saveWav(blob: Blob, take: TakeRecord) {
  downloadBlob(blob, `${safeFileName(take.name)}.wav`);
}

/**
 * "+N XP, take logged": the corner toast from sm up, a line in the record deck
 * on a phone. One is display:none at any width, so a screen reader hears it
 * once.
 */
function TakeLoggedNote({
  toast,
  onDismiss,
  className,
}: {
  toast: { xp: number; achievements: Achievement[] };
  onDismiss: () => void;
  className?: string;
}) {
  return (
    <div className={cn("rounded-2xl border border-violet/50 bg-panel2 p-4", className)} role="status">
      <div className="flex items-center justify-between gap-2">
        <span className="tabular font-mono text-lg text-violet-ink">+{toast.xp} XP</span>
        <button
          type="button"
          className="-m-3 flex size-11 shrink-0 items-center justify-center rounded text-dim hover:text-ink"
          aria-label="Dismiss notification"
          onClick={onDismiss}
        >
          ✕
        </button>
      </div>
      <div className="mt-0.5 text-xs text-mut">Take logged to your practice history.</div>
      {toast.achievements.length > 0 && (
        <ul className="mt-2 space-y-1.5 border-t border-line pt-2">
          {toast.achievements.map((a) => (
            <li key={a.id} className="flex items-center gap-2 text-sm">
              <span aria-hidden="true">{a.icon}</span>
              <span className="text-ink">{a.title}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export default function RecorderPageClient() {
  const isPro = useIsPro();
  const hydrated = useHydrated();
  const mountedRef = useRef(true);

  // --- store + takes ---
  const [takes, setTakes] = useState<TakeRecord[]>([]);
  const takesRef = useRef<TakeRecord[]>([]);
  const [persistent, setPersistent] = useState<boolean | null>(null);
  const [estimate, setEstimate] = useState<{ usage: number; quota: number } | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [loadingTakes, setLoadingTakes] = useState(true);
  const [storageIssues, setStorageIssues] = useState<Map<string, { action: "save" | "delete" }>>(() => new Map());
  const [mutations] = useState(() => createTakeMutations(openTakesStore));
  const deletingRef = useRef(new Set<string>());
  const deletedRef = useRef(new Set<string>());

  // --- mic + recording ---
  const [micState, setMicState] = useState<MicState>("idle");
  const [micError, setMicError] = useState<string | null>(null);
  const [analyser, setAnalyser] = useState<AnalyserNode | null>(null);
  const [recPhase, setRecPhase] = useState<RecPhase>("idle");
  const [countBeat, setCountBeat] = useState(0);
  const [countIn, setCountIn] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const micRef = useRef<ReturnType<typeof createRecorderMic> | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const startedAtRef = useRef(0);
  const tickRef = useRef(0);
  /** Whether the take being recorded has picked up any sound (soundHeard). */
  const heardRef = useRef(false);
  const analyserRef = useRef<AnalyserNode | null>(null);
  useEffect(() => {
    analyserRef.current = analyser;
  }, [analyser]);
  const countTimerRef = useRef(0);
  const countGroupRef = useRef<ToneGroup | null>(null);

  // --- playback ---
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [playbackSeek] = useState(createPlaybackSeek);
  const urlRef = useRef<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [loadedId, setLoadedId] = useState<string | null>(null);
  const loadedIdRef = useRef<string | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [playbackErrorId, setPlaybackErrorId] = useState<string | null>(null);
  const [playbackRecovery] = useState(() => createPlaybackRecovery((takeId) => {
    setIsPlaying(false);
    setPlaybackErrorId(takeId);
  }));
  const [positionSec, setPositionSec] = useState(0);

  // --- peaks cache ---
  const [peaksMap, setPeaksMap] = useState<Map<string, Peaks>>(() => new Map());
  const decodingRef = useRef(new Set<string>());

  // --- pitch analysis cache ---
  const { analysisMap, analysisErrors, ensureAnalysis, forgetAnalysis } = useTakeAnalysis();

  // --- review, downloads, compare, toast ---
  const [reviewId, setReviewId] = useState<string | null>(null);
  const [reviewRating, setReviewRating] = useState(0);
  const [reviewNote, setReviewNote] = useState("");
  const { busyIds: wavBusyIds, errors: wavErrors, download: downloadWav, forget: forgetWav } = useWavDownloads(saveWav);
  const [abPicks, setAbPicks] = useState<string[]>([]);
  const [toast, setToast] = useState<{ xp: number; achievements: Achievement[] } | null>(null);
  /**
   * Whether the corner copy of the toast is still up. Only the desktop
   * corner toast dismisses itself: on a phone the note sits in the record
   * deck (TakeLoggedNote), and closing it on a timer would move the page
   * under the singer's thumb.
   */
  const [toastFloating, setToastFloating] = useState(false);
  /**
   * The last take ran long enough to log but the mic heard nothing in it: it
   * is kept to play back, and this says why it earned nothing, as the studio
   * and the warmups do after a silent run.
   */
  const [silentTake, setSilentTake] = useState(false);

  useEffect(() => {
    takesRef.current = takes;
  }, [takes]);

  const refreshEstimate = useCallback(() => {
    if (typeof navigator === "undefined" || !navigator.storage?.estimate) return;
    void navigator.storage
      .estimate()
      .then((e) => {
        if (e.usage !== undefined && e.quota !== undefined) {
          setEstimate({ usage: e.usage, quota: e.quota });
        }
      })
      .catch(() => {});
  }, []);

  const loadTakes = useCallback(async () => {
    setLoadingTakes(true);
    setLoadError(false);
    try {
      const store = await openTakesStore();
      if (!mountedRef.current) return;
      setPersistent(store.persistent);
      const all = await store.getAll();
      if (!mountedRef.current) return;
      // Reading can finish after a new take or edit. Keep the current version
      // and never restore a take deleted while the read was outstanding.
      const merged = new Map([...all, ...takesRef.current].map((take) => [take.id, take]));
      const next = [...merged.values()].filter((take) => !deletedRef.current.has(take.id))
        .sort((a, b) => b.createdAt - a.createdAt);
      takesRef.current = next;
      setTakes(next);
    } catch {
      if (mountedRef.current) setLoadError(true);
    } finally {
      if (mountedRef.current) setLoadingTakes(false);
    }
  }, []);

  // Load persisted takes on mount.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- starts the asynchronous local store read
    void loadTakes();
    refreshEstimate();
  }, [loadTakes, refreshEstimate]);

  // Teardown: stop mic, timers, playback.
  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      window.clearInterval(tickRef.current);
      window.clearInterval(countTimerRef.current);
      countGroupRef.current?.cancel();
      countGroupRef.current = null;
      const rec = recorderRef.current;
      if (rec && rec.state !== "inactive") {
        try {
          rec.stop();
        } catch {
          // already stopped
        }
      }
      micRef.current?.dispose();
      micRef.current = null;
      playbackSeek.clear();
      playbackRecovery.pause(audioRef.current);
      if (urlRef.current) URL.revokeObjectURL(urlRef.current);
    };
  }, [playbackSeek, playbackRecovery]);

  // Auto-dismiss the corner XP toast.
  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToastFloating(false), 6000);
    return () => window.clearTimeout(t);
  }, [toast]);

  // --- peaks ---
  const ensurePeaks = useCallback((take: TakeRecord) => {
    if (peaksMap.has(take.id) || decodingRef.current.has(take.id)) return;
    decodingRef.current.add(take.id);
    void decodeTakeBlob(take.blob)
      .then((buffer) => {
        const peaks = computePeaks(buffer, 700);
        setPeaksMap((prev) => new Map(prev).set(take.id, peaks));
      })
      .catch(() => {})
      .finally(() => {
        decodingRef.current.delete(take.id);
      });
  }, [peaksMap]);

  useEffect(() => {
    const wanted = new Set([selectedId, ...abPicks]);
    for (const t of takes) {
      if (wanted.has(t.id)) {
        ensurePeaks(t);
        if (isPro) ensureAnalysis(t);
      }
    }
  }, [selectedId, abPicks, takes, ensurePeaks, ensureAnalysis, isPro]);

  // --- mic ---
  /** The mic went away mid-session: a take in progress is saved and the deck goes back to the gate's Try again. */
  const onMicEnded = useCallback(() => {
    if (!mountedRef.current) return;
    window.clearInterval(countTimerRef.current);
    countGroupRef.current?.cancel();
    countGroupRef.current = null;
    const rec = recorderRef.current;
    // A take is in progress until its stop event lands (finalizeTake clears
    // recorderRef). A browser may already have stopped the recorder with its
    // last track, so the stop is only asked for when it has not: either way
    // finalizeTake saves what was captured and brings the deck back to idle.
    const wasRecording = rec !== null;
    if (wasRecording) {
      setRecPhase("saving");
      if (rec.state !== "inactive") {
        try {
          rec.stop();
        } catch {
          // already stopping with its track
        }
      }
    } else {
      setRecPhase((phase) => (phase === "countin" ? "idle" : phase));
    }
    setAnalyser(null);
    setMicState("blocked");
    setMicError(
      wasRecording
        ? "The microphone stopped during the take. Any audio captured is kept below. Check it is still connected, then try again."
        : MIC_ENDED_MESSAGE,
    );
  }, []);

  /** Through the shared openMic: one permission-error table (lib/audio/mic.ts) and the device picker, which this room used to bypass. */
  const enableMic = useCallback(async () => {
    setMicState("requesting");
    setMicError(null);
    const session = micRef.current ?? createRecorderMic(openMic, getAudioContext, { onEnded: onMicEnded });
    micRef.current = session;
    const opened = await session.start();
    if (!opened || !mountedRef.current || micRef.current !== session) return;
    if (opened.error !== null) {
      setMicState("blocked");
      setMicError(opened.error);
      return;
    }
    // The device went away between the permission prompt and here: onMicEnded
    // has already put the gate back with its message, and the analyser in
    // hand belongs to the released stream.
    if (session.getStream() === null) return;
    setAnalyser(opened.analyser);
    setMicState("ready");
  }, [onMicEnded]);

  /**
   * Close the microphone between takes: the recording light goes off and, on
   * iOS, playback leaves the record route. The gate comes back, and its
   * Enable microphone reopens the same deck. Never mid-take: see the hold below.
   */
  const releaseMic = useCallback(() => {
    micRef.current?.dispose();
    micRef.current = null;
    setAnalyser(null);
    setMicError(null);
    setMicState("idle");
  }, []);

  // As in every other mic room: after the shared idle wait with no take or
  // count-in under way, the mic closes on its own (lib/audio/use-idle-mic-release.ts).
  useIdleMicRelease({ listening: micState === "ready", hold: recPhase !== "idle", stop: releaseMic });

  // The gate's "Enable microphone" is gone once the mic opens, and focus fell
  // to <body> with it. REC is the deck's live control (lib/audio/mic-focus.ts).
  const deckRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (micState === "ready") focusIfDropped(deckRef.current?.querySelector("button"));
  }, [micState]);

  // The take is what the singer recorded for, so on a phone its Play button
  // comes into view as it lands. Only a finished take opens a review, so a new
  // review id is a new take.
  const playbackRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!reviewId || !window.matchMedia("(max-width: 639px)").matches) return;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    playbackRef.current?.scrollIntoView({ block: "nearest", behavior: still ? "auto" : "smooth" });
  }, [reviewId]);

  // --- persistence helpers ---
  const clearStorageIssue = useCallback((id: string) => {
    setStorageIssues((previous) => {
      const next = new Map(previous);
      next.delete(id);
      return next;
    });
  }, []);

  const persistTake = useCallback(async (take: TakeRecord) => {
    if (deletingRef.current.has(take.id) || deletedRef.current.has(take.id)) return;
    try {
      await mutations.put(take);
      if (mountedRef.current) clearStorageIssue(take.id);
    } catch {
      // Keep the in-memory blob available to play/download even when storage
      // is full or unavailable. A retry uses the newest edited take.
      if (mountedRef.current) setStorageIssues((previous) => new Map(previous).set(take.id, { action: "save" }));
    }
  }, [mutations, clearStorageIssue]);

  const updateTake = useCallback(
    (id: string, patch: Partial<TakeRecord>) => {
      if (deletingRef.current.has(id)) return;
      const take = takesRef.current.find((t) => t.id === id);
      if (!take) return;
      const updated = { ...take, ...patch };
      const next = takesRef.current.map((t) => t.id === id ? updated : t);
      takesRef.current = next;
      setTakes(next);
      void persistTake(updated);
    },
    [persistTake],
  );

  // --- recording ---
  const finalizeTake = useCallback(
    (mimeType: string) => {
      window.clearInterval(tickRef.current);
      const durationSec =
        Math.round(Math.min(MAX_SEC, (performance.now() - startedAtRef.current) / 1000) * 10) / 10;
      const blob = new Blob(chunksRef.current, { type: mimeType });
      chunksRef.current = [];
      recorderRef.current = null;
      if (mountedRef.current) {
        setRecPhase("idle");
        setElapsed(0);
      }
      if (blob.size === 0 || durationSec < 0.3) return;

      const take: TakeRecord = {
        id: makeId(),
        name: nextTakeName(takesRef.current),
        createdAt: Date.now(),
        durationSec,
        mimeType,
        blob,
        starred: false,
      };
      takesRef.current = [take, ...takesRef.current];
      void persistTake(take);
      // A silent take is kept to play back, but it is not practice.
      const result = takeLogSeconds(durationSec, heardRef.current) !== null ? logSession({
        type: "recording",
        durationSec,
        detail: take.name,
      }) : null;
      if (!mountedRef.current) return;
      setTakes(takesRef.current);
      setSelectedId(take.id);
      setReviewId(take.id);
      setReviewRating(0);
      setReviewNote("");
      refreshEstimate();

      if (result) {
        setToast({ xp: result.xpGained, achievements: result.newAchievements });
        setToastFloating(true);
      }
      setSilentTake(!result && durationSec >= RECORDING_MIN_LOG_SEC);
    },
    [persistTake, refreshEstimate],
  );

  const beginCapture = useCallback(() => {
    const stream = micRef.current?.getStream();
    if (!stream) return;
    if (recorderRef.current) return;
    setMicError(null);
    chunksRef.current = [];
    startedAtRef.current = performance.now();
    heardRef.current = false;
    const capture = startRecorder(stream, {
      onData: (blob) => chunksRef.current.push(blob),
      onStop: finalizeTake,
      onError: () => {
        window.clearInterval(tickRef.current);
        if (mountedRef.current) {
          setMicError("Recording was interrupted. Any audio captured is kept below. Check your microphone before trying again.");
          setRecPhase("saving");
        }
      },
    });
    if (!capture.recorder) {
      setMicError(capture.error);
      setRecPhase("idle");
      return;
    }
    recorderRef.current = capture.recorder;
    setElapsed(0);
    setRecPhase("recording");
    // The last take's note gives way to the new take.
    setToast(null);
    setSilentTake(false);
    tickRef.current = window.setInterval(() => {
      const sec = (performance.now() - startedAtRef.current) / 1000;
      setElapsed(sec);
      const live = analyserRef.current;
      if (!heardRef.current && live && soundHeard(live)) heardRef.current = true;
      if (sec >= MAX_SEC) {
        const r = recorderRef.current;
        if (r && r.state !== "inactive") {
          setRecPhase("saving");
          r.stop();
        }
      }
    }, 200);
  }, [finalizeTake]);

  const toggleRecord = useCallback(() => {
    if (micState !== "ready") return;
    if (recPhase === "recording") {
      const rec = recorderRef.current;
      if (rec && rec.state !== "inactive") {
        setRecPhase("saving");
        rec.stop();
      }
      return;
    }
    if (recPhase === "countin") {
      window.clearInterval(countTimerRef.current);
      countGroupRef.current?.cancel();
      countGroupRef.current = null;
      setRecPhase("idle");
      return;
    }
    if (recPhase !== "idle") return;

    // Pause any playback so it doesn't bleed into the take.
    playbackRecovery.pause(audioRef.current);

    if (countIn) {
      setRecPhase("countin");
      setCountBeat(4);
      const t0 = audioNow() + 0.15;
      countGroupRef.current?.cancel();
      const group = createToneGroup();
      countGroupRef.current = group;
      for (let i = 0; i < 4; i++) clickAt(t0 + i * COUNT_IN_BEAT, i === 0, group.node);
      let n = 4;
      countTimerRef.current = window.setInterval(() => {
        n -= 1;
        if (n <= 0) {
          window.clearInterval(countTimerRef.current);
          countGroupRef.current?.cancel();
          countGroupRef.current = null;
          beginCapture();
        } else {
          setCountBeat(n);
        }
      }, COUNT_IN_BEAT * 1000);
    } else {
      beginCapture();
    }
  }, [micState, recPhase, countIn, beginCapture, playbackRecovery]);

  // --- playback ---
  const ensureAudio = useCallback((): HTMLAudioElement => {
    if (!audioRef.current) {
      const a = new Audio();
      a.addEventListener("timeupdate", () => {
        if (mountedRef.current) setPositionSec(a.currentTime);
      });
      a.addEventListener("play", () => {
        if (mountedRef.current && !a.paused && !a.error) setIsPlaying(true);
      });
      a.addEventListener("pause", () => {
        if (mountedRef.current && a.paused) setIsPlaying(false);
      });
      a.addEventListener("ended", () => {
        if (!mountedRef.current || !a.ended) return;
        setIsPlaying(false);
        setPositionSec(0);
      });
      audioRef.current = a;
    }
    return audioRef.current;
  }, []);

  const loadTake = useCallback(
    (take: TakeRecord) => {
      const a = ensureAudio();
      playbackSeek.clear();
      playbackRecovery.pause(a);
      if (urlRef.current) URL.revokeObjectURL(urlRef.current);
      urlRef.current = URL.createObjectURL(take.blob);
      a.src = urlRef.current;
      loadedIdRef.current = take.id;
      setLoadedId(take.id);
      setPositionSec(0);
      return a;
    },
    [ensureAudio, playbackSeek, playbackRecovery],
  );

  const playTake = useCallback((audio: HTMLAudioElement, take: TakeRecord) => {
    setPlaybackErrorId(null);
    playbackRecovery.play(audio, take.id);
  }, [playbackRecovery]);

  const togglePlay = useCallback(
    (take: TakeRecord) => {
      setSelectedId(take.id);
      const a = ensureAudio();
      if (loadedId === take.id && !a.error && playbackErrorId !== take.id) {
        if (a.paused) playTake(a, take);
        else playbackRecovery.pause(a);
      } else {
        // Reload even the same take after a failure: play() cannot clear a
        // failed media resource by itself.
        loadTake(take);
        playTake(a, take);
      }
    },
    [ensureAudio, loadTake, loadedId, playbackErrorId, playbackRecovery, playTake],
  );

  const seekTake = useCallback(
    (take: TakeRecord, fraction: number) => {
      setSelectedId(take.id);
      const a = ensureAudio();
      const wasPlaying = loadedId === take.id && !a.paused;
      const needsLoad = loadedId !== take.id || !!a.error;
      if (needsLoad) loadTake(take);
      const target = Math.max(0, Math.min(take.durationSec - 0.05, fraction * take.durationSec));
      playbackSeek.seek(a, target, setPositionSec);
      if (wasPlaying || needsLoad) playTake(a, take);
    },
    [ensureAudio, loadTake, loadedId, playbackSeek, playTake],
  );

  const deleteTake = useCallback(
    async (take: TakeRecord) => {
      if (deletingRef.current.has(take.id)) return;
      deletingRef.current.add(take.id);
      try {
        await mutations.remove(take.id);
      } catch {
        if (mountedRef.current) setStorageIssues((previous) => new Map(previous).set(take.id, { action: "delete" }));
        return;
      } finally {
        deletingRef.current.delete(take.id);
      }
      deletedRef.current.add(take.id);
      if (!mountedRef.current) return;
      clearStorageIssue(take.id);
      if (loadedIdRef.current === take.id) {
        playbackSeek.clear();
        playbackRecovery.pause(audioRef.current);
        if (urlRef.current) {
          URL.revokeObjectURL(urlRef.current);
          urlRef.current = null;
        }
        loadedIdRef.current = null;
        setLoadedId(null);
        setPositionSec(0);
      }
      setPeaksMap((prev) => {
        if (!prev.has(take.id)) return prev;
        const next = new Map(prev);
        next.delete(take.id);
        return next;
      });
      forgetAnalysis(take.id);
      forgetWav(take.id);
      setAbPicks((prev) => prev.filter((id) => id !== take.id));
      setSelectedId((prev) => (prev === take.id ? null : prev));
      setReviewId((prev) => (prev === take.id ? null : prev));
      takesRef.current = takesRef.current.filter((t) => t.id !== take.id);
      setTakes(takesRef.current);
      refreshEstimate();
    },
    [refreshEstimate, mutations, clearStorageIssue, forgetAnalysis, forgetWav, playbackSeek, playbackRecovery],
  );

  const downloadOriginal = useCallback((take: TakeRecord) => {
    downloadBlob(take.blob, `${safeFileName(take.name)}.${extForMime(take.mimeType)}`);
  }, []);

  const toggleAb = useCallback((id: string) => {
    setAbPicks((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (prev.length >= 2) return prev;
      return [...prev, id];
    });
  }, []);

  const playAb = useCallback(
    (id: string) => {
      const take = takesRef.current.find((t) => t.id === id);
      if (!take) return;
      const a = ensureAudio();
      // Quick switch: keep the current position so A/B lines up.
      const offset = loadedId !== null && loadedId !== id ? a.currentTime : -1;
      if (loadedId !== id || a.error) loadTake(take);
      setSelectedId(take.id);
      if (offset >= 0) {
        const target = Math.min(offset, Math.max(0, take.durationSec - 0.05));
        playbackSeek.seek(a, target, setPositionSec);
      }
      playTake(a, take);
    },
    [ensureAudio, loadTake, loadedId, playbackSeek, playTake],
  );

  // --- self-review ---
  const saveReview = useCallback(() => {
    if (!reviewId) return;
    updateTake(reviewId, {
      rating: reviewRating > 0 ? reviewRating : undefined,
      note: reviewNote.trim() || undefined,
    });
    setReviewId(null);
  }, [reviewId, reviewRating, reviewNote, updateTake]);

  // --- keyboard: space = play/pause selected, R = record ---
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const shortcut = recorderShortcut(e);
      if (shortcut === "play") {
        const take = takes.find((t) => t.id === selectedId);
        if (take) {
          e.preventDefault();
          togglePlay(take);
        }
      } else if (shortcut === "record") {
        e.preventDefault();
        toggleRecord();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [takes, selectedId, togglePlay, toggleRecord]);

  // --- derived ---
  const selectedTake = takes.find((t) => t.id === selectedId) ?? null;
  const reviewTake = takes.find((t) => t.id === reviewId) ?? null;
  const abA = takes.find((t) => t.id === abPicks[0]) ?? null;
  const abB = takes.find((t) => t.id === abPicks[1]) ?? null;
  const recording = recPhase === "recording";
  const starredCount = takes.filter((t) => t.starred).length;

  const progressFor = (take: TakeRecord) =>
    loadedId === take.id && take.durationSec > 0
      ? Math.min(1, positionSec / take.durationSec)
      : 0;

  return (
    <PageShell
      kicker="Recorder"
      title="Voice recorder for singing practice"
      subtitle="Record yourself singing in takes of up to five minutes, listen back, A/B two takes and star the ones worth keeping. Free with no daily limit, and every take stays on this device."
      actions={
        takes.length > 0 ? (
          <>
            <Pill tone="violet">
              {takes.length} {takes.length === 1 ? "take" : "takes"}
            </Pill>
            {starredCount > 0 && <Pill tone="ok">{starredCount} starred</Pill>}
          </>
        ) : undefined
      }
    >
      <div className="grid gap-6 lg:grid-cols-5">
        {/* ------- left column: deck + playback + compare ------- */}
        <div className="space-y-6 lg:col-span-3">
          {/* Record deck */}
          <Card>
            {/* The label row comes with the live deck: before the mic opens it
                held only "Record deck", and its 40px pushed the gate's one
                button below a 375x667 phone's first screen (r4-seo-tools-01). */}
            {micState === "ready" && (
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <SectionLabel>Record deck</SectionLabel>
                <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  className={cn(
                    "flex min-h-11 items-center gap-2 rounded-full border px-3 text-xs transition-colors",
                    countIn
                      ? "border-violet/50 text-violet-ink"
                      : "border-line text-mut hover:border-line2 hover:text-ink",
                  )}
                  aria-pressed={countIn}
                  onClick={() => setCountIn((v) => !v)}
                >
                  <span
                    className={cn(
                      "h-2 w-2 rounded-full",
                      countIn ? "bg-violet" : "border border-line2",
                    )}
                    aria-hidden="true"
                  />
                  Count-in (4 clicks)
                </button>
                {/* Stop mic, as in the studio and analyzer; only between takes.
                    It keeps its place during one: on a phone the row wraps with
                    it, and REC jumped up under the thumb when it went. */}
                <button
                  type="button"
                  className={cn(
                    "flex min-h-11 items-center rounded-full border border-line px-3 text-xs text-mut transition-colors hover:border-line2 hover:text-ink",
                    recPhase !== "idle" && "invisible",
                  )}
                  onClick={releaseMic}
                >
                  Stop mic
                </button>
                </div>
              </div>
            )}

            {micState !== "ready" ? (
              // No Pro line here: the locked pitch panel below is the page's one ask.
              <MicGate
                bare
                className="py-2"
                title="Hear your voice back"
                description="Record a take, play it back, compare two."
                privacy="Takes are saved in this browser, never uploaded."
                enableLabel={micState === "requesting" ? "Waiting for permission…" : "Enable microphone"}
                disabled={micState === "requesting"}
                onEnable={() => void enableMic()}
                error={micState === "blocked" ? (micError ?? "The microphone is blocked.") : null}
                audioSetup={<AudioSetup />}
              />
            ) : (
              <>
                <div ref={deckRef} className="mb-4 flex flex-wrap items-center gap-5">
                  <Button
                    variant="rec"
                    className="h-20 w-20 rounded-full p-0"
                    aria-label={
                      recording
                        ? "Stop recording"
                        : recPhase === "countin"
                          ? "Cancel count-in"
                          : "Start recording"
                    }
                    onClick={toggleRecord}
                    disabled={recPhase === "saving"}
                  >
                    {recording || recPhase === "countin" ? (
                      <IconStop className="h-7 w-7" />
                    ) : (
                      <span className="flex flex-col items-center">
                        <IconRecordDot className="h-5 w-5" />
                        <span className="font-mono text-[11px] tracking-[0.14em]">REC</span>
                      </span>
                    )}
                  </Button>

                  <div className="min-w-0 flex-1">
                    {recording ? (
                      <div className="flex items-baseline gap-3">
                        <span
                          className="mb-0.5 inline-block h-3 w-3 shrink-0 self-center rounded-full bg-rec animate-recblink"
                          aria-hidden="true"
                        />
                        <span className="tabular font-mono text-3xl text-ink">
                          {fmtClock(elapsed)}
                        </span>
                        <span className="tabular font-mono text-sm text-dim">/ 5:00</span>
                      </div>
                    ) : recPhase === "countin" ? (
                      <div className="flex items-baseline gap-3">
                        <span className="tabular font-mono text-3xl text-violet-ink">{countBeat}</span>
                        <span className="text-sm text-mut">count-in…</span>
                      </div>
                    ) : recPhase === "saving" ? (
                      <span className="text-sm text-mut">Saving take…</span>
                    ) : silentTake ? (
                      // Beside REC, on a phone's first screen: the take below
                      // it is kept, and this says why it earned nothing.
                      <p className="text-sm text-mut" role="status">
                        <span className="text-ink">{NO_SOUND_TITLE}.</span> The mic heard nothing in that
                        take, so it was kept to play back but not logged. Sing a little louder or closer
                        to the mic, or check the input, then record again.
                      </p>
                    ) : (
                      <p className="text-sm text-mut">
                        {/* R only where there is a keyboard to press it on. */}
                        <span className="pointer-coarse:hidden">
                          Press REC or{" "}
                          <kbd className="rounded border border-line2 bg-panel2 px-1.5 py-0.5 font-mono text-[11px] text-ink">
                            R
                          </kbd>{" "}
                          to start.
                        </span>
                        <span className="hidden pointer-coarse:inline">Tap REC to start.</span>{" "}
                        Takes stop automatically at 5:00.
                      </p>
                    )}
                  </div>
                </div>
                <LiveWaveform analyser={analyser} height={110} />
                {micError && <MicAlert message={micError} className="mt-4 text-sm text-mut" />}
              </>
            )}
            {/* On a phone the note sits here, under the deck: the corner
                toast covered REC and the 5:00 line for six seconds after
                every logged take. */}
            {toast && (
              <TakeLoggedNote
                toast={toast}
                onDismiss={() => setToast(null)}
                className="mt-4 sm:hidden"
              />
            )}
          </Card>

          {/* Playback of selected take */}
          {selectedTake && (
            <div ref={playbackRef} className="scroll-mt-20 scroll-mb-24">
              <Card>
                <div className="mb-3 flex items-center justify-between gap-3">
                  <SectionLabel>Playback</SectionLabel>
                  <span className="tabular font-mono text-xs text-mut">
                    {fmtClock(loadedId === selectedTake.id ? positionSec : 0)} /{" "}
                    {fmtClock(selectedTake.durationSec)}
                  </span>
                </div>
                <div className="mb-3 flex items-center gap-3">
                  <button
                    type="button"
                    className={cn(
                      "flex h-11 w-11 shrink-0 items-center justify-center rounded-full border transition-colors",
                      loadedId === selectedTake.id && isPlaying
                        ? "border-violet-ink bg-violet-ink text-panel"
                        : "border-line2 text-ink hover:border-violet hover:text-violet-ink",
                    )}
                    aria-label={
                      loadedId === selectedTake.id && isPlaying
                        ? `Pause ${selectedTake.name}`
                        : `Play ${selectedTake.name}`
                    }
                    onClick={() => togglePlay(selectedTake)}
                  >
                    {loadedId === selectedTake.id && isPlaying ? (
                      <IconPause className="h-5 w-5" />
                    ) : (
                      <IconPlay className="ml-0.5 h-5 w-5" />
                    )}
                  </button>
                  <div className="min-w-0">
                    <div className="tabular truncate font-mono text-sm text-ink">
                      {selectedTake.name}
                    </div>
                    <div className="text-xs text-dim">
                      <span className="pointer-coarse:hidden">
                        Space plays and pauses. Click the waveform to scrub.
                      </span>
                      <span className="hidden pointer-coarse:inline">Tap the waveform to scrub.</span>
                    </div>
                  </div>
                </div>
                {playbackErrorId === selectedTake.id && (
                  <div role="alert" className="mb-3 rounded-xl border border-rec/30 bg-panel2 p-3 text-sm text-mut">
                    <p>“{selectedTake.name}” couldn’t play. Try again, or download the original recording to keep it.</p>
                    <div className="mt-2 flex flex-wrap gap-2">
                      <Button variant="outline" size="sm" onClick={() => togglePlay(selectedTake)}>Retry playback</Button>
                      <Button variant="outline" size="sm" onClick={() => downloadOriginal(selectedTake)}>Download original</Button>
                    </div>
                  </div>
                )}
                <PeaksWaveform
                  peaks={peaksMap.get(selectedTake.id) ?? null}
                  progress={progressFor(selectedTake)}
                  height={84}
                  onSeek={(f) => seekTake(selectedTake, f)}
                />
                {selectedTake.note && (
                  <p className="mt-3 text-sm text-mut">&ldquo;{selectedTake.note}&rdquo;</p>
                )}
              </Card>
            </div>
          )}

          {/* Self-review prompt */}
          {reviewTake && (
            <Card className="animate-fadeup border-violet/40">
              <div className="mb-3 flex items-center justify-between gap-3">
                <SectionLabel>Quick self-review</SectionLabel>
                <span className="tabular font-mono text-xs text-mut">{reviewTake.name}</span>
              </div>
              <p className="mb-3 text-sm text-mut">How did that take feel? Optional, and honest is best.</p>
              <div
                className="mb-3 -ml-2.5 flex items-center"
                role="radiogroup"
                aria-label="Self-rating, 1 to 5 stars"
              >
                {[1, 2, 3, 4, 5].map((n) => (
                  <button
                    key={n}
                    type="button"
                    role="radio"
                    aria-checked={reviewRating === n}
                    aria-label={`${n} star${n === 1 ? "" : "s"}`}
                    className={cn(
                      "flex size-11 items-center justify-center rounded transition-colors",
                      n <= reviewRating ? "text-violet-ink" : "text-dim hover:text-violet-ink",
                    )}
                    onClick={() => setReviewRating((r) => (r === n ? 0 : n))}
                  >
                    <IconStar filled={n <= reviewRating} className="h-6 w-6" />
                  </button>
                ))}
              </div>
              <input
                value={reviewNote}
                onChange={(e) => setReviewNote(e.target.value)}
                maxLength={120}
                placeholder="One-line note: what worked, what to fix"
                aria-label="Self-review note"
                className="mb-4 min-h-11 w-full rounded-xl border border-line bg-panel2 px-3 py-2 text-base sm:text-sm text-ink placeholder:text-dim"
              />
              <div className="flex gap-2">
                <Button variant="violet" size="sm" onClick={saveReview}>
                  Save review
                </Button>
                <Button variant="ghost" size="sm" onClick={() => setReviewId(null)}>
                  Skip
                </Button>
              </div>
            </Card>
          )}

          {/* After a take and once the self-review is answered or skipped; "Your practice record", not "Take saved", because an account does not back up audio. */}
          <AccountSavePrompt when={takes.length > 0 && !reviewTake} />

          {/* A/B compare */}
          <Card>
            <div className="mb-3 flex items-center justify-between gap-3">
              <SectionLabel>A/B compare</SectionLabel>
              {abPicks.length > 0 && (
                <button
                  type="button"
                  className="-my-3 min-h-11 px-3 text-xs text-dim hover:text-ink"
                  onClick={() => setAbPicks([])}
                >
                  Clear
                </button>
              )}
            </div>
            {abA && abB ? (
              <div className="space-y-4">
                {[
                  { label: "A" as const, take: abA },
                  { label: "B" as const, take: abB },
                ].map(({ label, take }) => (
                  <div key={take.id}>
                    <div className="mb-1.5 flex items-center justify-between gap-2">
                      <div className="flex min-w-0 items-center gap-2">
                        <span className="tabular shrink-0 rounded border border-cool/50 px-1.5 font-mono text-[11px] text-cool">
                          {label}
                        </span>
                        <span className="tabular truncate font-mono text-xs text-ink">
                          {take.name}
                        </span>
                      </div>
                      <span className="tabular font-mono text-xs text-dim">
                        {fmtClock(take.durationSec)}
                      </span>
                    </div>
                    <PeaksWaveform
                      peaks={peaksMap.get(take.id) ?? null}
                      progress={progressFor(take)}
                      height={56}
                      onSeek={(f) => seekTake(take, f)}
                    />
                  </div>
                ))}
                <div className="flex gap-2">
                  <Button
                    variant={loadedId === abA.id && isPlaying ? "violet" : "outline"}
                    size="sm"
                    onClick={() => playAb(abA.id)}
                    aria-label={`Play take A: ${abA.name}`}
                  >
                    <IconPlay className="h-3.5 w-3.5" /> Play A
                  </Button>
                  <Button
                    variant={loadedId === abB.id && isPlaying ? "violet" : "outline"}
                    size="sm"
                    onClick={() => playAb(abB.id)}
                    aria-label={`Play take B: ${abB.name}`}
                  >
                    <IconPlay className="h-3.5 w-3.5" /> Play B
                  </Button>
                  {isPlaying && (loadedId === abA.id || loadedId === abB.id) && (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => playbackRecovery.pause(audioRef.current)}
                      aria-label="Pause comparison playback"
                    >
                      <IconPause className="h-3.5 w-3.5" /> Pause
                    </Button>
                  )}
                </div>
                <p className="text-xs text-dim">
                  Switching keeps your place, so you can flip between takes mid-phrase.
                </p>
              </div>
            ) : (
              <p className="text-sm text-mut">
                Pick two takes with the A/B buttons in the list to line them up and switch
                between them while listening.
              </p>
            )}
          </Card>

          {/* Where a take goes next: the only follow-ups used to be the review and A/B. */}
          {takes.length > 0 && (
            <Card>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <SectionLabel>Next</SectionLabel>
                  <p className="mt-2 max-w-md text-sm text-mut">
                    Sing the same phrase into the analyzer to see its harmonics and tone, or take it against a melody.
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <LinkButton href="/analyze" variant="outline" size="sm">
                    See your tone
                  </LinkButton>
                  <LinkButton href="/songs" variant="ghost" size="sm">
                    Sing a song
                  </LinkButton>
                </div>
              </div>
            </Card>
          )}

          {isPro && (
            <Card>
              <div className="flex items-center gap-2">
                <SectionLabel>Pitch analysis</SectionLabel>
                <ProChip />
              </div>
              {selectedTake ? (
                analysisMap.has(selectedTake.id) ? (
                  <div className="mt-4">
                    <TakePitchPanel
                      analysis={analysisMap.get(selectedTake.id)!}
                      name={selectedTake.name}
                    />
                  </div>
                ) : analysisErrors.has(selectedTake.id) ? (
                  <div role="alert" className="mt-4 text-sm text-mut">
                    <p>Pitch analysis couldn’t finish for {selectedTake.name}. Your recording is still in your takes.</p>
                    <Button variant="outline" size="sm" className="mt-2" onClick={() => ensureAnalysis(selectedTake, true)}>
                      Retry pitch analysis
                    </Button>
                  </div>
                ) : (
                  <p role="status" className="mt-4 font-mono text-[11px] uppercase tracking-[0.14em] text-dim">
                    Analyzing {selectedTake.name}…
                  </p>
                )
              ) : (
                <p className="mt-4 text-sm text-mut">
                  Select a take to see its pitch trace: every note you held,
                  drawn over time.
                </p>
              )}
              {[abA, abB].filter((take): take is TakeRecord =>
                take !== null && take !== undefined && take.id !== selectedId && analysisErrors.has(take.id)
              ).map((take) => (
                <div key={take.id} role="alert" className="mt-4 text-sm text-mut">
                  <p>Pitch analysis couldn’t finish for {take.name}. Your recording is still in your takes.</p>
                  <Button variant="outline" size="sm" className="mt-2" onClick={() => ensureAnalysis(take, true)}>
                    Retry pitch analysis for {take.name}
                  </Button>
                </div>
              ))}
              {abA &&
                abB &&
                analysisMap.has(abA.id) &&
                analysisMap.has(abB.id) && (
                  <div className="mt-6">
                    <AbPitchOverlay
                      a={analysisMap.get(abA.id)!}
                      b={analysisMap.get(abB.id)!}
                      nameA={abA.name}
                      nameB={abB.name}
                    />
                  </div>
                )}
            </Card>
          )}

          {/* The free preview of Pro's pitch panel, behind the pre-paint not-pro marker so it is in the first paint (CLS 0.03 to 0.04 otherwise). */}
          {(!hydrated || !isPro) && (
            <div {...prepaintMarker(hydrated, { plan: "not-pro" })}>
              <LockedPanel
                label="Take pitch analysis"
                gives="The pitch line of each take, and two takes overlaid."
                sample
              >
                <TakeSample className="p-4" />
              </LockedPanel>
            </div>
          )}
        </div>

        {/* ------- right column: takes list ------- */}
        <div className="lg:col-span-2">
          <Card className="lg:sticky lg:top-6">
            <div className="mb-4 flex items-center justify-between gap-3">
              <SectionLabel>Takes</SectionLabel>
              {persistent === false && (
                <Pill tone="rec">Won&rsquo;t persist</Pill>
              )}
            </div>

            {persistent === false && (
              <p className="mb-3 rounded-xl border border-rec/30 bg-panel2 px-3 py-2 text-xs text-mut">
                Browser storage is unavailable, so takes are kept in memory only and will be lost when
                you close this tab. Download anything you want to keep.
              </p>
            )}

            {loadError && (
              <div role="alert" className="mb-3 rounded-xl border border-rec/30 bg-panel2 p-3 text-sm text-mut">
                <p>Your saved takes couldn&rsquo;t be loaded. They haven&rsquo;t been deleted.</p>
                <Button variant="outline" size="sm" className="mt-2" onClick={() => void loadTakes()} disabled={loadingTakes}>
                  Retry loading takes
                </Button>
              </div>
            )}

            {storageIssues.size > 0 && (
              <div role="alert" className="mb-3 space-y-3 rounded-xl border border-rec/30 bg-panel2 p-3 text-sm text-mut">
                {[...storageIssues].map(([id, issue]) => {
                  const take = takes.find((item) => item.id === id);
                  if (!take) return null;
                  return (
                    <div key={id}>
                      <p>
                        {issue.action === "save"
                          ? `“${take.name}” couldn't be saved. Download it before leaving this page, or free up browser storage and retry.`
                          : `“${take.name}” couldn't be deleted. It is still in your takes.`}
                      </p>
                      <div className="mt-2 flex flex-wrap gap-2">
                        <Button variant="outline" size="sm" onClick={() => {
                          if (issue.action === "save") void persistTake(take);
                          else void deleteTake(take);
                        }}>
                          {issue.action === "save" ? "Retry saving" : "Retry deleting"}
                        </Button>
                        {issue.action === "save" && (
                          <Button variant="outline" size="sm" onClick={() => downloadOriginal(take)}>
                            Download take
                          </Button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {takes.filter((take) => wavErrors.has(take.id)).map((take) => (
              <div key={take.id} role="alert" className="mb-3 rounded-xl border border-rec/30 bg-panel2 p-3 text-sm text-mut">
                <p>“{take.name}” couldn’t be converted to WAV. Your original recording is still available.</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  <Button variant="outline" size="sm" onClick={() => void downloadWav(take)}>
                    Retry WAV download
                  </Button>
                  <Button variant="outline" size="sm" onClick={() => downloadOriginal(take)}>
                    Download original
                  </Button>
                </div>
              </div>
            ))}

            {takes.length === 0 && loadingTakes ? (
              <p role="status" className="py-6 text-sm text-mut">Loading your takes…</p>
            ) : takes.length === 0 && !loadError ? (
              <>
                {/* What a take looks like here, before there is one. */}
                <FigureFrame className="mb-3" caption="A saved take, as this list shows it">
                  <WaveformFigure />
                </FigureFrame>
                <EmptyState
                  title="No takes yet"
                  hint={
                    micState === "ready"
                      ? "Press REC. Your takes show up here with playback, stars, and downloads."
                      : "Enable the microphone, then press REC. Your takes stay on this device."
                  }
                />
              </>
            ) : (
              <ul className="no-scrollbar max-h-[70vh] space-y-2 overflow-y-auto">
                {takes.map((take) => (
                  <TakeRow
                    key={take.id}
                    take={take}
                    selected={selectedId === take.id}
                    playing={loadedId === take.id && isPlaying}
                    progress={progressFor(take)}
                    abLabel={
                      abPicks[0] === take.id ? "A" : abPicks[1] === take.id ? "B" : null
                    }
                    abDisabled={abPicks.length >= 2 && !abPicks.includes(take.id)}
                    wavBusy={wavBusyIds.has(take.id)}
                    onSelect={() => setSelectedId(take.id)}
                    onTogglePlay={() => togglePlay(take)}
                    onToggleStar={() => updateTake(take.id, { starred: !take.starred })}
                    onRename={(name) => updateTake(take.id, { name })}
                    onDelete={() => void deleteTake(take)}
                    onDownloadOriginal={() => downloadOriginal(take)}
                    onDownloadWav={() => void downloadWav(take)}
                    onToggleAb={() => toggleAb(take.id)}
                  />
                ))}
              </ul>
            )}

            <div className="mt-4 border-t border-line pt-3 text-xs text-dim">
              {estimate ? (
                <span className="tabular font-mono">
                  Storage: {fmtBytes(estimate.usage)} used of {fmtBytes(estimate.quota)}
                </span>
              ) : (
                <span>Takes are stored locally in your browser.</span>
              )}
            </div>
          </Card>
        </div>
      </div>

      {/* XP toast, from sm up. Below that it renders in the record deck. */}
      {toast && toastFloating && (
        <TakeLoggedNote
          toast={toast}
          onDismiss={() => setToast(null)}
          className="animate-fadeup fixed right-4 bottom-4 z-50 hidden w-72 shadow-lg sm:block"
        />
      )}
    </PageShell>
  );
}
