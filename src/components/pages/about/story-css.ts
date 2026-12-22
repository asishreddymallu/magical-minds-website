/** Latha's story: the portrait beside the text on wide screens, above it otherwise. */
export const STORY_CSS = `
@layer components {
  .about-story { display: grid; grid-template-columns: minmax(0, 1fr); gap: 2.5rem; margin-top: 3rem; }
  .about-story-text { display: grid; gap: 1.25rem; max-width: 40rem; overflow-wrap: anywhere; }
  .about-portrait { width: min(100%, 22rem); aspect-ratio: 4 / 5; border-radius: 1.5rem; overflow: hidden; background-color: var(--color-navy-800); box-shadow: var(--shadow-soft); }
  .about-portrait img { display: block; width: 100%; height: 100%; object-fit: cover; }
  .about-portrait[data-standin] { display: grid; place-items: center; }
  @media (min-width: 64rem) {
    .about-story[data-portrait] { grid-template-columns: minmax(0, 5fr) minmax(0, 7fr); gap: 4rem; align-items: start; }
    .about-portrait { width: 100%; max-width: none; }
  }
}
`;
