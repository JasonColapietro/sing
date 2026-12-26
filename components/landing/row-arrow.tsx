/** The quiet arrow at the end of a row that is one link. */
export function RowArrow() {
  return (
    <svg
      viewBox="0 0 16 16"
      width="16"
      height="16"
      aria-hidden="true"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="shrink-0 text-dim transition-colors group-hover:text-violet-ink"
    >
      <path d="M3 8h10M9 4l4 4-4 4" />
    </svg>
  );
}
