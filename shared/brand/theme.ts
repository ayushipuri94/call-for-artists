/**
 * The Ayushi Draws a Blank look, in one place. Website pages and the newsletter both read from here,
 * so changing a colour or font here changes it everywhere.
 */
export const theme = {
  colors: {
    paper: "#fbf8f3", // page background behind the doodles
    panel: "#ffffff",
    ink: "#22201d",
    soft: "#6f6a63",
    coral: "#ff8a73",
    sun: "#ffd25e",
    sky: "#8fd0ee",
    mint: "#9fe0c4",
    lilac: "#cfb7e8",
  },
  /** Rotating accent for cards and chips. */
  accents: ["#9fe0c4", "#cfb7e8", "#ffd25e", "#8fd0ee", "#ff8a73"],
  fonts: {
    hand: "Caveat, 'Comic Sans MS', cursive", // titles
    body: "Nunito, 'Helvetica Neue', Arial, sans-serif",
    googleHref: "https://fonts.googleapis.com/css2?family=Caveat:wght@600;700&family=Nunito:wght@400;600;700&display=swap",
  },
  brandName: "Ayushi Draws a Blank",
  /** Shown under the signup form and in every footer. TODO: confirm the handle. */
  instagram: "ayushidrawsablank",
  /** Where the calls come from, shown beside the signup form on the home page. */
  sourcesNote: "Every list is gathered by hand: from chats with artists at openings and events, tips and recommendations from local artists, lots of networking, and a weekly sweep of galleries, arts councils and listing sites.",
  /** The little trust note beside / under the signup form. */
  trustNote: "Made with love by Ayushi, a fellow artist. Your email stays with me: no spam, never shared, unsubscribe in one click.",
  productName: "Art Calls in your city!",
} as const;

export const accent = (i: number) => theme.accents[i % theme.accents.length]!;
