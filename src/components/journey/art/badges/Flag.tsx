/** Starters' badge: a flag on the starting line. Drawn in gold in a 24 box. */
export function FlagIcon() {
  return (
    <>
      <path d="M6 3v18" fill="none" className="stroke-gold" strokeWidth={2} strokeLinecap="round" />
      <path d="M7 4h11l-3 4 3 4H7z" className="fill-gold" />
    </>
  );
}
