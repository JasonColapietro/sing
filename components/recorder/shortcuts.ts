const TEXT_ENTRY = 'input, textarea, select, [contenteditable]:not([contenteditable="false"])';
const CONTROLS =
  'button, a, input, textarea, select, summary, [role="button"], [role="slider"], [role="radio"], [role="tab"]';

/**
 * Recorder-wide shortcuts. Space presses whatever control has focus, so it
 * plays a take only when none does. R activates no control, and the room puts
 * focus on REC as the mic opens, so it yields only to somewhere R is typed.
 */
export function recorderShortcut(event: KeyboardEvent): "play" | "record" | null {
  if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey) return null;
  const target = event.target as HTMLElement | null;
  if (target?.isContentEditable) return null;
  if (event.key === " ") return target?.closest?.(CONTROLS) ? null : "play";
  if (event.key.toLowerCase() === "r") {
    // Held down, R repeats, and each repeat would start or stop a take.
    return event.repeat || target?.closest?.(TEXT_ENTRY) ? null : "record";
  }
  return null;
}
