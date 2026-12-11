/**
 * The query-ownership register: the clusters of pages on this site that were
 * ranking for half of one query each, with a recorded decision about which page
 * owns the query and what the others answer instead.
 *
 * Why this file exists. Three clusters here were competing with themselves, and
 * they were found by measuring rather than by guessing: the title and
 * description of every indexable page were compared pairwise on content words,
 * and these three sat at the top of the list by a clear margin. Shared
 * vocabulary alone is not competition, so each one was then read to check that
 * the pages really were bidding for one intent.
 *
 * Every entry is a decision rather than an observation. The first three are
 * `differentiate`, and that is not a default: every page in them is a working
 * room that a visitor can use, so consolidating would have retired a tool to fix
 * a title. What was actually wrong in each case was the framing, which is what
 * changed. A consolidation is still expressible here, and `retired` plus a
 * permanent redirect in `next.config.ts` is what it would have to carry.
 *
 * `lib/query-ownership.test.tsx` binds the register to the pages. It renders
 * each one and fails when a recorded scope line is not printed, when a page
 * stops linking to the page it hands the other question to, or when two pages in
 * a cluster carry descriptions that could be swapped without anyone noticing.
 */

export type OwnershipDecision = "differentiate" | "consolidate";

export interface OwnedPage {
  /** Route path, as the sitemap spells it. */
  href: string;
  /** The question this page is now the only page on the site answering. */
  question: string;
  /**
   * A sentence the page prints verbatim, so a visitor arriving from search is
   * told which of the cluster's questions they landed on. Plain prose, no
   * interpolation, so the rendered HTML can be searched for it.
   */
  scopeLine: string;
  /**
   * A phrase that must appear in this page's description and must not appear in
   * any sibling's. Metadata is where a differentiation is faked most cheaply, so
   * the distinguishing phrase is recorded rather than assumed.
   */
  descriptionMark: string;
}

export interface QueryCluster {
  id: string;
  /** The query the pages were splitting between them. */
  query: string;
  decision: OwnershipDecision;
  /**
   * The anchor page first. Every other page in the cluster has to link to the
   * anchor, and the anchor has to link to every other page, so the split is
   * navigable in both directions rather than asserted in metadata.
   */
  pages: readonly OwnedPage[];
  /** Set on a `consolidate` entry: the URL that now redirects. */
  retired?: string;
  /**
   * A page outside the cluster that owns the head query the cluster's pages
   * sit under ("vocal warm up exercises" belongs to the /warmups room). Every
   * page in the cluster links to it and none of them targets its query.
   */
  defersTo?: { href: string; query: string };
  reason: string;
}

export const QUERY_OWNERSHIP: readonly QueryCluster[] = [
  {
    id: "rangeTest",
    query: "vocal range test",
    decision: "differentiate",
    pages: [
      {
        href: "/range",
        question: "Can I find out my range right now, in this browser?",
        scopeLine:
          "This is the test itself, free in the browser and with nothing to install.",
        descriptionMark: "needs nothing to install",
      },
      {
        href: "/voice",
        question: "Where do I get the Suede Voice app for my phone?",
        scopeLine: "This page is the app download rather than the test itself.",
        descriptionMark: "Download Suede Voice",
      },
    ],
    reason:
      "The measured worst case on this site. /voice carried the store name, 'Suede Voice: Vocal " +
      "Range Test', as its title, and /range carried 'Free Vocal Range Test', so the two pages " +
      "competed on the site's single most valuable query while answering different intents: one " +
      "visitor wants to take a test now and the other wants an app on a phone. The body of /voice " +
      "already explained the split and linked across; nothing in either title or description did. " +
      "The test keeps the query. The app page keeps the brand and now leads with the install, " +
      "which is what someone searching for it by name is after anyway.",
  },
  {
    id: "famousRanges",
    query: "famous singers vocal ranges",
    decision: "differentiate",
    pages: [
      {
        href: "/singers",
        question: "What range does the catalog report for this singer, and how does mine compare?",
        scopeLine:
          "This page is the chart: every reported catalog range on one keyboard, filterable, with your own range overlaid on top of them.",
        descriptionMark: "on one keyboard",
      },
      {
        href: "/atlas",
        question: "How is that voice built, and what would borrowing from it cost me?",
        scopeLine: "The Voice Atlas is a listening guide to the singers behind the numbers.",
        descriptionMark: "voice by voice",
      },
    ],
    reason:
      "A reference chart and a book about the same voices, both opening on the same six words. " +
      "They are genuinely two pages: one answers a lookup in a second and the other is eighty " +
      "thousand words of argument, and a reader wanting the figure does not want the book. " +
      "Consolidating either into the other would have been absurd. What was missing was each page " +
      "saying which it is, near the top, where a visitor from search actually lands.",
  },
  {
    id: "practiceTools",
    query: "singing practice tools",
    decision: "differentiate",
    pages: [
      {
        href: "/tools",
        question: "Where are the metronome, the keyboard and the drone?",
        scopeLine:
          "This tab is the metronome, the keyboard and the drone. The recorder and the spectrogram are separate rooms with pages of their own,",
        descriptionMark: "an on-screen keyboard",
      },
      {
        href: "/recorder",
        question: "Can I cut a take, compare two and keep the good one?",
        scopeLine:
          "This is the recorder: one room with one job, which is cutting a take, comparing two of them and keeping the ones worth keeping.",
        descriptionMark: "voice recorder for singers",
      },
      {
        href: "/analyze",
        question: "What does my own voice look like as harmonics?",
        scopeLine: "This is the spectrogram room rather than the tools console:",
        descriptionMark: "live spectrogram",
      },
    ],
    reason:
      "A hub bidding for its own leaves' queries. The tools tab absorbed the recorder and the " +
      "spectrogram when the header shrank, and its title and description then enumerated both: " +
      "'Metronome, Keyboard, Drone, Recorder', and a description naming the spectrogram analyzer. " +
      "So the hub competed with two pages it links to and could not outrank either, while diluting " +
      "its own claim on the console modules. The tab now claims the three modules it contains, and " +
      "the two rooms keep the queries that name them. The cards on the tab already linked both, so " +
      "nothing about discovery changed.",
  },
  {
    id: "vocalWarmUps",
    query: "vocal warm ups",
    decision: "differentiate",
    defersTo: { href: "/warmups", query: "vocal warm up exercises" },
    pages: [
      {
        href: "/guides/best-vocal-warm-ups",
        question: "Which warm-up exercises are worth my time, and in what order?",
        scopeLine: "This guide ranks the exercises and gives a 10-minute order to run them in.",
        descriptionMark: "ranked best first",
      },
      {
        href: "/guides/5-minute-vocal-warm-up",
        question: "What can I do when I only have five minutes?",
        scopeLine: "This guide is the quick routine: six exercises in five timed minutes.",
        descriptionMark: "timed 5-minute",
      },
      {
        href: "/guides/vocal-warm-ups-by-voice-type",
        question: "Where should my voice type start and turn around?",
        scopeLine: "This guide changes the starting notes and the focus for each voice type.",
        descriptionMark: "soprano, alto, tenor",
      },
      {
        href: "/guides/vocal-warm-ups-for-choir",
        question: "How do I warm up a whole choir together?",
        scopeLine: "This guide is for a choir warming up together, with chord tuning and blend.",
        descriptionMark: "chord tuning and blend",
      },
      {
        href: "/guides/vocal-warm-ups-for-actors",
        question: "How do I warm up a speaking voice before a show or a talk?",
        scopeLine: "This guide warms up a speaking voice for the stage or a talk.",
        descriptionMark: "public speakers",
      },
    ],
    reason:
      "Four guides each sold a 10-minute warm-up and two shared the term 'vocal warm ups for " +
      "singers', while the /warmups room owns 'vocal warm up exercises' as the place to run one. " +
      "Every page answers a different question (which exercises, how fast, which voice, which " +
      "group), so none was retired. The ranked guide now owns the 10-minute order and its " +
      "keyword; the 5-minute guide owns the quick routine; the voice-type, choir and actor guides " +
      "own their audiences; and each one links back to the ranking and to the room.",
  },
  {
    id: "learnToSing",
    query: "learn to sing",
    decision: "differentiate",
    pages: [
      {
        href: "/learn",
        question: "Where do I start learning to sing, and which part of the site does what?",
        scopeLine: "This page is the map: each path below opens the part of Suede Sing built for that job.",
        descriptionMark: "free vocal training plan",
      },
      {
        href: "/learn/voice",
        question: "Is there a free course I can follow lesson by lesson?",
        scopeLine: "This page is the course itself: seven stages of short lessons, each ending in a self-check.",
        descriptionMark: "seven-stage singing course",
      },
      {
        href: "/guides/singing-lessons",
        question: "Should I take lessons with a teacher, and how do I choose one?",
        scopeLine: "This guide is about lessons with a teacher: the formats, what sets the cost and how to choose.",
        descriptionMark: "how to pick a teacher",
      },
      {
        href: "/guides/how-to-teach-yourself-to-sing",
        question: "Can I learn without a teacher, and what do I learn in what order?",
        scopeLine: "This guide is the self-study plan: twelve weeks of learning to sing without a teacher.",
        descriptionMark: "12-week self-study plan",
      },
      {
        href: "/guides/how-to-practice-singing-at-home",
        question: "How do I set up a room at home and run a session in it?",
        scopeLine: "This guide is about practicing at home: the room, the session and the neighbors.",
        descriptionMark: "room setup",
      },
    ],
    reason:
      "/learn owns 'learn to sing' and the beginner plan; /learn/voice owns the free lesson-by-lesson " +
      "course; three guides then bid for 'learn how to sing', 'singing lessons' and the /programs " +
      "term 'singing practice routine'. Each answers a different question (a teacher, self-study, " +
      "the room at home), so all stay. The practice-at-home guide gave up the /programs term, and " +
      "every page now says which question it answers and links back to the /learn map.",
  },
];
