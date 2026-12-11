# Fleet pass 6 · Rooms lane (workflow and bugs)

Read-only audit of `fleet-pass-6` (= main at 2711c51, rounds 27–29 plus #316). Nothing in /home/user/sing was edited. Every claim cites file:line at 2711c51. The repo is a 50-commit shallow clone, so pass 5's base (ef801f4) is not in history and status is judged against the code as it stands.

---

## 1. Status of pass-5 findings

| Pass-5 finding | Status | Evidence |
|---|---|---|
| B1 "Pick a song first" dropped a newcomer into an unscored listen run | **FIXED** | `songs/songs-client.tsx:121-122` adds separate `browsing` state; `:375-384` only sets listen mode on a deep link. `micStepForStart` (`:93-97`) returns "ask", so the card's Sing press asks for the mic (`:255-262`). If the singer refuses, the run opens on Play with the player's own Enable microphone. |
| B2 Studio "Sing again adds to the time" threw the time away | **FIXED** (sub-item open) | `studio-client.tsx:110-112` `carriesOver`; `:370-389` keeps clock, stats and heardMs on a carry. Still open: the card prints the 1 Hz tick `elapsed` (`:473`), not `toast.log.durationSec`, so it can read one second short of what was saved. |
| B3 /pro "#pro-packs" lands inside a closed `<details>` | **FIXED** | `warmups-client.tsx:193-210` opens the folds (`revealInFolds`, `:969`) on load and on hashchange. |
| B4 The X inside a routine step did three different things | **PARTLY** | All three runners now say "Finish step" (`practice/step-intro.tsx:14,24-27`, `ear/session.tsx:169`, `breath/*:useStepCloseLabel`, `exercise-player.tsx:1019`), and ear no longer ends the whole routine (`ear-runner.tsx:346`). The behaviour still differs, though: see new bug R1. |
| B5 Metronome glow class contained spaces | **FIXED** | `tools/metronome.tsx:235-236`. |
| B6 Step titles not announced | **FIXED** | `step-intro.tsx:88-91,189-193` focuses the `<h2 tabIndex=-1 aria-label="Up next: …">`. |
| B7 "Sing" opened on Play in some places and auto-started in others | **FIXED** | `songs/library.tsx:517,558,692` all pass `autoStart`. The dice and the setlist (`:455,477`) open on Play, and their labels say so. |
| P1-1 Fresh /progress: five "nothing here" states | **FIXED** | `progress-client.tsx:1006-1046` shows `Example` sample charts and calendar when `isFresh`. `progress-client.test.tsx:52-63` pins one range ask and no dead text. |
| P2-1 Analyzer had six names, no gate, no device picker | **FIXED** | Kicker "Voice analyzer" (`analyze-client.tsx:177`), `room-rail.tsx:70`, `site-footer.tsx:59`, `app/learn/page.tsx:93`. `MicGate` + `AudioSetup` + "Try again" on error (`:196-224`). |
| P2-2 Songs hand-rolled the cap guard | **FIXED** (mostly) | Imports the shared `CAPPED_REASON` and `showCapWall` (`songs-client.tsx:5`). It still calls them by hand at `:251,522,555,580` instead of using `useCappedStart`. This is acceptable because `startSong` is async. |
| P2-3 Breath/ear slides lack prev chip and Pro clock | **PARTLY** | Prev chips: breath `breath-runner.tsx:374-384`, ear `ear-runner.tsx:300-318`. The clock is still free-minutes only (`earIntroFreeLeft` returns null for Pro, `ear-runner.tsx:57`; same in breath `:391`), so Pro sees no "~N min left", while warmups always shows it (`routine-runner.tsx:176-180`). |
| P2-4 Recorder carried its own mic gate | **FIXED** | `recorder-page.tsx:818-829` uses `MicGate bare … audioSetup`. |
| P2-5 Programs list had no Start | **FIXED** | `programs-client.tsx:121-129` Start/Continue on every card, with a leave confirmation at `:510-516`. |
| P3-1 Coach card has no button | **STILL OPEN** | `progress/coach.tsx:479-484`: item titles are text links; there is no start control. |
| P3-2 Recorder empty state said "Hit record" | **FIXED** | `recorder-page.tsx:1280` "No takes yet", with a captioned `WaveformFigure` (`:1276`). |
| P3-3 Warmups newcomer `<details>` have no affordance | **STILL OPEN** | `warmups-client.tsx:849-865`: `list-none`, `group` unused, no chevron. |
| P3-4 "First up" on a `?step=` link reads "Up next" | **STILL OPEN** | `step-intro.tsx:108` keys on `stepIndex === 0`. Breath (`breath-runner.tsx:378-380`, `?step=`) and warmups without warm-in (`routine-runner.tsx:236`) open on "Up next". |
| P3-5 Tools kicker "Studio tools" | **FIXED** | `tools-page.tsx:103` "Tools". |
| P3-6 Analyzer and tools end on nothing | **PARTLY** | The analyzer gate offers Record a take / Warm up after a run (`analyze-client.tsx:212-222`). Tools still has no next row (`tools-page.tsx:105-118`). |
| P3-7 Silent setlist "Sing again" stayed primary when capped | **FIXED** | `songs/session-summary.tsx:558-593`. |
| P3-8 Three saved-card copies | **STILL OPEN** | `scoreTone` is at `songs/session-summary.tsx:34` and `warmups/session-summary.tsx:144`; `TONE_TEXT` is at songs `:40`, `result-card.tsx:16` and warmups `:150`. |
| Pass-4 carry: Pro asks stacked 3–5 deep | **FIXED** | Range result: one free-plan line (`result-view.tsx:828`) and one `LockedPanel` (`:1108`). Recorder: `LockedPanel` only (`:1189`). /progress uses `ProSlotProvider` (`progress-client.tsx:924`, `pro/slot.tsx`). |
| Pass-4 carry: `AudioSetup` missing in ear/breath | **FIXED** | `SessionAudioSetup` in `pitch-match-game.tsx:390`, `melody-echo-game.tsx:237`, `note-catcher-game.tsx:335`, `breath-cue-drill.tsx:337`, `sustain-test.tsx:418`. |
| Pass-4 carry: ear share URL | **STILL OPEN** | `ear-runner.tsx:194` `url: ${SITE_URL}/ear-training` names neither the routine nor the game. |
| Pass-4 carry: Recorder had four names | **FIXED** | No "take recorder" left (grep). |
| Pass-4 carry: icons triplicated | **PARTLY** | `songs/icons.tsx` and `warmups/icons.tsx` re-export `components/icons.tsx`. `recorder/icons.tsx` keeps its own 16-grid set. |
| Pass-4 carry: RoutineCard primitive | **STILL OPEN** | Whole-card `<button>` with the caption "Pick a length, press start" and no visible Start word (`warmups/routine-home.tsx:175,191`, `ear-training-client.tsx:260-265`). |

---

## 2. Bugs (ranked)

### R1 (P2, high confidence) · Ear "Finish step" throws away the rounds of the game in progress, while warmups and breath keep them
`components/ear/ear-runner.tsx:346`, `components/ear/session.tsx:169-182`, compare `breath/box-breathing.tsx:210-235`, `warmups/exercise-player.tsx:1018`

1. Start an ear routine. Step 2, Pitch match, plays 7 of 10 rounds.
2. Press the X, labelled "Finish step" (the same label as warmups and breath).
3. `GameShell` passes `onClose={onExit}` directly. The runner's `onExit` is `runner.closeStep(phase.step, null)`.
4. Nothing reaches `useLogEarSession` (`session.tsx:477`, which runs only on `session.done`). The 7 rounds are not logged, earn no XP or streak and give no program tick. The results row reads "skipped" (`ear-runner.tsx:189`).
5. The same press in breath calls `endEarly()` → `finish(partial)`, and in warmups calls `endExercise`. Both log what was done.

**Fix:** give `GameShell` an `onFinishEarly` for the routine case. When `session.results.length > 0`, call `onComplete({ score, results, … })` through the same `useLogEarSession` path. One way: set a `finishedEarly` flag that makes `session.done` true so `StepDone` logs. Close with null only when no round was played. **Effort:** S. **Test:** `ear/session.test.ts`: in a routine, Finish step after 3 rounds calls `onComplete` with 3 results and `logSession` once; with 0 rounds it closes with null.

### R2 (P2, high confidence) · The Recorder never releases the microphone
`components/recorder/recorder-page.tsx:285-302` (unmount only), `:373-391`

1. On /recorder, press Enable microphone and record one take.
2. Play the take back, rename it, or read the page for ten minutes. `micRef` is disposed only in the unmount cleanup (`:297`). The room has no Stop mic control and does not call `useIdleMicRelease`.
3. The browser's recording light stays on. On iOS an open capture keeps the page on the play-and-record route, which lowers take playback. Every other mic room releases the mic: songs, warmups and breath through `useIdleMicRelease`, ear at done (`ear-runner.tsx:273-276`), and studio and analyzer through "Stop mic".

**Fix:** `useIdleMicRelease({ listening: micState === "ready", hold: recPhase !== "idle", stop: () => { micRef.current?.dispose(); micRef.current = null; setAnalyser(null); setMicState("idle"); } })`. REC reopens through `enableMic` when `micState !== "ready"`; the gate's button already does this. **Effort:** S. **Test:** `recorder-callbacks.test.ts`: when idle (not recording) for `MIC_IDLE_RELEASE_MS`, `dispose` is called and the gate returns; while recording or in count-in it is not.

### R3 (P3, high confidence) · The ear slide labels a silent game "skipped"
`components/ear/ear-runner.tsx:301-316`

A listening game the mic heard nothing of has `prev.silent`, so `prevScore = null`, and no `scoreLabel` is passed. `StepIntroSlide` then prints "skipped" (`step-intro.tsx:174`). The results row for the same step says "no sound" (`ear-runner.tsx:189`).

**Fix:** `scoreLabel: prev?.silent ? "no sound" : prevScore === null ? undefined : …`. **Effort:** XS. **Test:** a props test that a silent previous step gives a chip reading "no sound".

### R4 (P3, high confidence) · "First up" missing on a resumed run (pass-5 P3-4, still open)
`practice/step-intro.tsx:108`, `breath/breath-runner.tsx:378`, `warmups/routine-runner.tsx:236`

A program's `/breath?routine=x&step=3` and a warmups `?step=3` link without warm-in open on "Up next", and the heading's aria-label reads "Up next: …" for the first slide of the run.

**Fix:** pass `kicker={phase.step === runner.firstStep ? "First up" : undefined}` in breath. In warmups use `phase.step === firstStep && !warmInFirst`. **Effort:** XS. **Test:** breath-runner render with `startStep=2` contains "First up".

### R5 (P3, medium confidence) · Tool time logs practice while the tab is hidden
`components/tools/tools-page.tsx:19-81`

`useFlushOnExit` flushes on `hidden`. It then restarts `activeSince` because the tool is still running (`:71-74`), and the 1 s interval, throttled but still running, keeps logging 5-minute chunks. Steps: start the drone or metronome, switch tabs for an hour, come back. Twelve "Practice tools" sessions are logged, with XP and a streak day. The studio pauses its clock while hidden (`studio-client.tsx:398-413`).

**Fix:** on `visibilitychange` hidden, bank and set `activeSince = null`; on visible, restart it if `activeTools.size > 0`. **Effort:** XS. **Test:** a `useToolTime` unit test with a fake clock: 10 min hidden logs nothing.

### R6 (P3, high confidence, cosmetic) · The studio card shows the display tick, not the logged length
`studio-client.tsx:473`. Pass `result.log?.durationSec ?? elapsed`. **Effort:** XS.

### R7 (P3, low confidence) · Timers that outlive the page
`analyze-client.tsx:105-109` and `tools-page.tsx:26-30`: `noteTimer` is never cleared on unmount. It is harmless in React 19 (setState on an unmounted component is a no-op), but it is inconsistent with the recorder's cleanup. **Fix:** `useEffect(() => () => clearTimeout(noteTimer.current), [])`. **Effort:** XS.

Checked and clean, with no bug found:
- `useStepRunner` closures (`practice/step-runner.ts`): no runner calls record and quit in one event.
- Pitch-match loops and timers (`pitch-match-game.tsx:208-320`): device-loss replay and stale-frame guard are both present.
- Songs cap check before the mic await (`songs-client.tsx:249-262`).
- Deep links against the cap: warmups `:411`, ear `:116-124` and breath `:155-160` all read the store or the live cap. Songs `:286-296` never opens while capped.
- `focusIfDropped` uses `preventScroll`, so the round-29 result heading (`result-view.tsx:640-654`) does not jump.
- Divisions in summaries are guarded (`warmups/lib.ts:120`, `routine-summary.tsx:95`, `breath-runner.tsx:273`, `songs/grade.ts:94`).
- The round-29 shaky-note threshold sorts by accuracy, so a real weak note is not hidden (`lib/analytics.ts:187`).

---

## 3. Workflow findings

### P1
None. The first-note path is one tap plus the permission prompt in range, studio, warmups, analyze, ear and breath. Songs takes two taps (gate, then card Sing). Recorder takes two (Enable, then REC).

### P2

**W1 · "Finish step" means three things again** · `ear-runner.tsx:346` vs `box-breathing.tsx:233` vs `exercise-player.tsx:1018` · The labels were unified in pass 5's fix, but the outcomes differ (R1). **Fix:** as R1. **Effort:** S. **Test:** one table test over the three runners: Finish step after partial work → results row shows a score, not "skipped".

**W2 · The restart verb drifts across result screens** · `practice/results-screen.tsx:130` "Play again" (ear, breath, warmups routine); "Sing again" in songs (`session-summary.tsx:566`), studio (`studio-client.tsx:485`) and the pitch meter (`pitch-meter.tsx:851`); "Start again" in the analyzer (`analyze-client.tsx:206`). **Fix:** "Sing again" wherever the mic is used. Keep "Play again" only for a no-mic ear routine, or use "Sing again" everywhere. Add these to `ROUTINE_LABELS`. **Effort:** XS. **Test:** a copy lint over `components/**` for `Play again|Start again` outside the allowed file.

**W3 · First mic ask labelled "Start singing" on the /range meter** · `range/pitch-meter.tsx:851`. Every other first ask says "Enable microphone" (canonical). **Fix:** `enableLabel={low !== null ? "Sing again" : undefined}`. **Effort:** XS. **Test:** `pitch-meter.test.tsx` checks the gate button text.

**W4 · Pro sees no time left on ear and breath slides** (pass-5 P2-3, rest) · `ear-runner.tsx:52-61,327`, `breath-runner.tsx:391`. **Fix:** use `introClockLabel(earRoutineSeconds(rest), cap.isPro ? null : cap.leftSec)` as warmups does. **Effort:** S. **Test:** slide props test for Pro: "~N min left".

### P3

**W5 · Coach "Today's session" has no Start button** (pass-5 P3-1) · `progress/coach.tsx:479-484`. **Fix:** a `LinkButton size="sm"` "Start" for item 1. **Effort:** S. **Test:** `coach.test.tsx`.

**W6 · Routine cards say "press start" and show no Start** (pass-4 carry) · `warmups/routine-home.tsx:175,191`, `ear-training-client.tsx:260-265`. **Fix:** a visible "Start" pill inside the card button, or caption "Pick a length". **Effort:** XS.

**W7 · ContinueCard verbs** · `warmups-client.tsx:734,766,792`, `ear-training-client.tsx:247`, `breath-studio.tsx:268` override the shared default "Start" (`learn-home.tsx:399`) with "Start routine" or "Start exercise". **Fix:** drop the overrides; keep "Enable mic and start" and "Available tomorrow". **Effort:** XS.

**W8 · The cap slide's close is "Back" inside a routine** · `practice/free-cap.tsx:229,239`. It ends the run to results, which is what "Exit routine" means on every other slide. **Fix:** `closeLabel={ROUTINE_LABELS.exit}`, and label the bottom button the same. **Effort:** XS.

**W9 · Tools ends on nothing** (pass-5 P3-6 rest) · `tools-page.tsx:105-118`. **Fix:** a one-line row: "Warm up with the drone on" → /warmups, "Record a take" → /recorder. **Effort:** XS.

**W10 · Warmups folds have no open/closed cue** (P3-3) · `warmups-client.tsx:849-865`. **Fix:** a chevron with `group-open:rotate-180`. **Effort:** XS.

**W11 · Ear share link is the room, not the run** · `ear-runner.tsx:194`. **Fix:** `/ear-training?routine=${routine.id}`. This deep link already exists (`ear-training-client.tsx:119`). **Effort:** XS. **Test:** EarRunResults share URL contains `routine=`.

---

## 4. Terminology (drift only)

| Concept | Variants still in code | Pick |
|---|---|---|
| Restart after a result | "Play again" `results-screen.tsx:130` · "Sing again" `songs/session-summary.tsx:566`, `studio-client.tsx:485`, `pitch-meter.tsx:851` · "Start again" `analyze-client.tsx:206` | "Sing again" (mic rooms) |
| First mic ask | "Enable microphone" (canonical, everywhere) · "Start singing" `pitch-meter.tsx:851` | "Enable microphone" |
| Room start on ContinueCard | "Start routine" `ear-training-client.tsx:247`, `breath-studio.tsx:268`, `warmups-client.tsx:734,792` · "Start exercise" `warmups-client.tsx:766` · default "Start" `learn-home.tsx:399` | "Start" |
| Close on the cap slide in a routine | "Back" `free-cap.tsx:229,239` vs "Exit routine" on every other slide | "Exit routine" |
| Finish step (label is unified, meaning is not) | keeps work: warmups and breath; discards it: ear (R1) | one behaviour: keep partial work |
| Recorder / Voice analyzer | Consistent. Only the analyzer page h1 "Live voice spectrogram and tone analyzer" and the home `app/page.tsx:47` "Voice spectrogram and tone analyzer" differ (SEO titles, acceptable) | Recorder / Voice analyzer |
| Program restart | Unified "Restart from day 1" (`programs-client.tsx:381`, `today-card.tsx:267,611`) | OK |
| Stop the mic | Unified "Stop mic" (`studio-client.tsx:447`, `analyze-client.tsx:184`) | OK |

---

## 5. Image gaps that remain

1. **Ear training has no figure anywhere.** There is none on the home cards (`ear-training-client.tsx`), none on step slides (`ear-runner.tsx:320`, text only), and none in game gates. Add a small sample figure per game on the slide: two keys lit for Interval, the cents needle at "+8" for Pitch match, a 4-note contour for Melody echo (reuse `figures/melody-contour.tsx`).
2. **Breath step slides are text only** (`breath-runner.tsx:397`), although `breath/drill-figures.tsx` already draws each drill. Pass the drill's figure as slide children.
3. **The analyzer's sample spectrogram has no visible "Sample" caption** (`analyze-client.tsx:240`, `spectrogram-figure.tsx:58` says so only in its aria-label). The other gates wrap their samples in `FigureFrame caption`. The Tone card (empty canvas, "Ring band 0.0%") and the Vocal load card are blank before the mic is on. Add a sample tone bar chart labelled "Sample".
4. **Programs calendar tiles and today-card rows have no room glyphs** (`programs-client.tsx:154-200`, `today-card.tsx`). `landing/glyphs.tsx` is ready to use. The list cards now have a `WeekStrip` (pass-5 image 5, done).
5. **Coach items have no room glyphs** (`coach.tsx:470-490`).
6. **VoiceCard "No range on file" has no faded `RangeFigure`** (`progress/voice-card.tsx:123-136`).
7. **The Recorder A/B empty state is a sentence** (`recorder-page.tsx:1121-1124`). Use two stacked `WaveformFigure` miniatures labelled A and B.

Done since pass 5: /progress fresh sample charts and calendar, Recorder empty-list waveform, programs WeekStrip.

---

## 6. What is good

- **The B1 fix is the right shape.** `micStepForStart` separates "ask", "reopen" and "none" in one tested function. A refused ask still opens the song, and a failed reopen brings the gate back with its error and "Continue without a mic".
- **Studio carry-over is honest.** A short stop with a note heard banks the seconds and the locks. A silent stop throws them away. A 0.2 s Stop shows nothing.
- **Mic lifetimes are deliberate in most rooms.** `useIdleMicRelease` holds the mic for 15 s so "Sing again" does not re-prompt. Songs holds it on a silent summary, which shows input level. Ear stops it at results. The Recorder is the one exception (R2).
- **Focus is handled on every transition checked.** Gate to live control, slide heading, range result (sr-only heading), songs summary title. Each uses `focusIfDropped` with `preventScroll`, so nothing jumps.
- **The pitch-match game is careful.** Stale frames are rejected after a hidden tab. Replays are blocked through speakers while singing. A lost device replays the unscored round. Holds are continuous, not cumulative.
- **Every deep link respects the cap.** Ear and breath read the stores, not the prerender's `cap`. Warmups and songs consume their link only after the gate and never while capped.
- **One Pro ask per surface** on range result, recorder and /progress (`ProSlot`).
