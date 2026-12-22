/**
 * The AyushiDrawsABlank look, in one place. Website pages and the newsletter both read from here,
 * so changing a colour or font here changes it everywhere.
 */
export const theme = {
  /** Newsletter width on desktop, in px. Phones shrink it to fit. The doodle strips are drawn at this width (pnpm render:email-art). */
  emailWidth: 760,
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
  brandName: "AyushiDrawsABlank",
  /** Shown under the signup form and in every footer. TODO: confirm the handle. */
  instagram: "ayushidrawsablank",
  /** Where the calls come from, shown beside the signup form on the home page. */
  sourcesNote: "Hand-picked from chats with artists at events, local recommendations, lots of networking, and a weekly sweep of galleries and arts sites.",
  /** The little trust note beside / under the signup form. */
  trustNote: "Made with love by Ayushi, a fellow artist. Your email stays with me: no spam, never shared, unsubscribe in one click.",
  productName: "Art Calls in your city!",
  /** The "Hi, I'm Ayushi" card beside the signup form on the home page. */
  founder: {
    name: "Ayushi",
    /** A file in apps/worker/assets (e.g. "ayushi.jpg"). Empty shows a doodle instead. */
    photo: "ayushi.jpg",
    hello: "Hi, I'm Ayushi\u00a0👋",
    intro: "I'm an amateur artist. Five years in Vancouver, now in Seattle.",
    vision: "All the tools I wish I had as an artist, starting with easy access to places to show your art.",
    story:
      "When I started out, calls for artists were scattered everywhere and I couldn't tell real from scam. Most real opportunities came through networking, years in. So here they are: checked, in one place, free.",
    email: "ayushi_draws_a_blank@gmail.com",
  },
} as const;

export const accent = (i: number) => theme.accents[i % theme.accents.length]!;
