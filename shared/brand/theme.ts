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
    intro: "An artist in Seattle / Vancouver.",
    /** The big handwritten line. An arrow after it points at the signup form. */
    line: "Here's everything I wish I'd had when I started out",
    email: "ayushi_draws_a_blank@gmail.com",
  },
  /** The About page, in Ayushi's voice. Each entry is a heading and its paragraphs. */
  about: [
    {
      heading: "The vision",
      text: [
        "This is my best effort at putting together every art call around your city: from Facebook groups, Instagram, gallery websites, networking and word of mouth. It's my attempt to make art opportunities accessible to everyone, not just the people who already know where to look.",
      ],
    },
    {
      heading: "Why I made it",
      text: [
        "When I started out in Vancouver, calls for artists were scattered everywhere, and I couldn't tell which were real and which were scams. Most of the real opportunities I found came through networking, several years in. Now I'm in Seattle, starting again, and building what I wish I'd had back then.",
      ],
    },
    {
      heading: "My art",
      text: [
        "I paint with coffee. It's my signature medium, and I also work in pyrography, mixed media, canvas, cardboard, shoes and murals. I like that every surface asks for something different.",
        "I've had a solo show, Espresso Yourself, at Slice of Life Gallery in Vancouver, and shown in group exhibitions with One More Life Gallery and in West Vancouver.",
      ],
    },
    {
      heading: "Build this with me",
      text: [
        "I'm hoping to grow this into a small artists' collective that keeps it free and brings it to more cities. Know a call I'm missing, or want to help bring this to your city? I'd love to hear from you.",
      ],
    },
  ],

} as const;

export const accent = (i: number) => theme.accents[i % theme.accents.length]!;
