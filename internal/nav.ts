/**
 * internal/nav.ts — THE single source of truth for site-wide navigation.
 *
 * Why this file exists
 * --------------------
 * Docusaurus renders the navbar and footer from `themeConfig.navbar` /
 * `themeConfig.footer`, and every page — MDX docs, blog posts, and the
 * hand-written React pages under `site/pages/**` — is wrapped in `@theme/Layout`,
 * which renders exactly that one navbar and that one footer. So a single
 * rendering path already existed. What was missing was a single *data* path.
 *
 * The Level 2 areas are read straight out of `level_2.csv` at build time, which
 * is the registry Product Management edits. Add a row there and the area shows
 * up in the "More" menu, in the footer, and (via its directory) in the sidebar —
 * on every page of the site, with no per-page work.
 *
 * Drift is a build error, not a surprise: `assertGroupsCoverCsv()` fails the
 * build if a CSV key is missing from, or duplicated across, the menu groups.
 *
 * NODE-SIDE ONLY. This module reads the filesystem, so it must never be imported
 * by a client component. Anything the browser needs is handed across via
 * `siteConfig.customFields` (see `clientNavData()`).
 *
 * Consumed by:
 *   - docusaurus.config.ts   → navbar items, footer columns, customFields,
 *                              docs.sidebarItemsGenerator
 *   - internal/sidebars.ts   → the three left bars
 *   - src/theme/Footer/Links/MultiColumn  → reads customFields.footerColumnLinks
 *   - src/theme/NavbarItem/NavbarNavLink  → renders the `subLabel` two-line labels
 */

import fs from "node:fs";
import path from "node:path";

/** Base route of the docs plugin. Keep in sync with `presets.classic.docs`. */
export const DOCS_BASE = "";

/**
 * Locate level_2.csv without relying on `import.meta.url` or `__dirname`, either
 * of which may be absent depending on how Docusaurus transpiles the TS config.
 */
const LEVEL_2_CSV = (() => {
  const candidates = [
    path.resolve(process.cwd(), "level_2.csv"),
    path.resolve(process.cwd(), "..", "level_2.csv"),
  ];
  const found = candidates.find((p) => fs.existsSync(p));
  if (!found) {
    throw new Error(
      `internal/nav.ts: could not find level_2.csv. Looked in:\n  ${candidates.join("\n  ")}`,
    );
  }
  return found;
})();

/* ------------------------------------------------------------------ *
 * level_2.csv
 * ------------------------------------------------------------------ */

/** Minimal RFC 4180 reader — the CSV has quoted fields containing commas. */
function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;

  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          quoted = false;
        }
      } else {
        field += c;
      }
    } else if (c === '"') {
      quoted = true;
    } else if (c === ",") {
      row.push(field);
      field = "";
    } else if (c === "\n") {
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else if (c !== "\r") {
      field += c;
    }
  }
  if (field.length > 0 || row.length > 0) {
    row.push(field);
    rows.push(row);
  }
  return rows;
}

/** A Level 2 area — one directory under `site/docs/`, fronted by `overview.mdx`. */
export type Level2 = {
  /** Directory name under site/docs/ — the `level_2_key` column. */
  key: string;
  /** Human title, used in nav, footer and sidebar. */
  title: string;
  /** Position from the `nav_order` column. */
  order: number;
  /**
   * The `primary` column. TRUE means this area is one of the movement's own
   * headline arguments, and it is what the FOOTER is built from — the footer
   * carries the primary areas and nothing else, so that the bottom of every
   * page is a short list of what we actually stand for rather than a second
   * copy of the whole site map. The "More" menu still carries every area.
   */
  primary: boolean;
  /** Second line under the title in menus. Four to six words, no full stop. */
  subLabel: string;
};

function readCsvAreas(): Omit<Level2, "subLabel">[] {
  const rows = parseCsv(fs.readFileSync(LEVEL_2_CSV, "utf8")).filter(
    (r) => r.length > 3,
  );
  const header = rows[0].map((h) => h.trim());
  const col = (name: string) => {
    const i = header.indexOf(name);
    if (i < 0) {
      throw new Error(`level_2.csv is missing the "${name}" column`);
    }
    return i;
  };
  const [k, t, o, p] = [
    col("level_2_key"),
    col("title"),
    col("nav_order"),
    col("primary"),
  ];

  return rows
    .slice(1)
    .map((r) => ({
      key: r[k].trim(),
      title: r[t].trim(),
      order: Number(r[o].trim()),
      primary: r[p].trim().toLowerCase() === "true",
    }))
    .filter((a) => a.key.length > 0)
    .sort((a, b) => a.order - b.order);
}

/**
 * The short second line shown under each title in menus. Keyed by
 * `level_2_key`. A key with no entry here falls back to its title alone, so a
 * new CSV row never breaks the build over copywriting.
 */
const SUB_LABELS: Record<string, string> = {
  start_here: "What this is, in sixty seconds",
  the_problem: "What is actually broken",
  congress_for_citizens: "Who Congress actually works for",
  non_partisan_site: "Why this door takes no side",
  the_movement: "Charter, pillars, and joining",
  how_it_works: "The core loop, end to end",
  get_started: "Hosted, or on your computer",
  social_contract: "The yardstick we measure against",
  american_ethics: "What capture costs beyond money",
  problems: "The ranked, sourced catalog",
  rigged_economy: "Named out loud, with receipts",
  deep_state: "Documented, sourced at the door",
  us_intelligence: "Serving this country only",
  foreign_intelligence: "Nobody else picks our leaders",
  influencers: "Who pays the voice in your feed",
  election_integrity: "Check the count yourself",
  no_forever_wars: "No needless war, no draft",
  no_social_credit: "The American version, named",
  laws: "The four law libraries",
  problem_laws: "Enacted, and nobody asked us",
  fix_laws: "From problem to bill text",
  good_bills: "Written, waiting for a sponsor",
  good_laws: "Passed, blocked, or never voted",
  replace_incumbents: "Elections, and nothing else",
  politicians: "Awards earned, and the wall",
  legacy_politicians: "The people with a voting record",
  new_politicians: "Never been in office",
  monkey: "How much they broke it",
  llama: "How much they repaired it",
  flamingo: "Outside the voting record",
  voting_records: "How we know how they voted",
  qualifications: "Sixteen public rubrics",
  meritocracy: "Earned, with a hard ceiling",
  trust_scores: "Real citizens, counted as real",
  decisions: "Record where you stand",
  values: "Your ethics, applied at scale",
  evidence: "Deciding when proof is withheld",
  communities: "Doing the work together",
  take_action: "What you can do this week",
  conferences: "Citizens vote on the speakers",
  karma: "The citizen side of the ledger",
  open_data: "Clone it and check every claim",
  ai: "What the AI never decides",
  repos: "Inspect it, fork it, run it",
  features: "Everything the software does",
  four_doors: "One app, one record, five doors",
  videos: "Hear it in our own words",
};

/**
 * `level_2_key`s of the four party front doors. Their rows live in level_2.csv
 * like every other area, but they are pinned top-level navbar items rather than
 * stops on the ordered reading path, so they are held apart here — see PARTIES.
 *
 * These are the one-letter codes, and they must match three other places or the
 * build breaks: the directory name under `site/docs/`, the `level_2_key` column
 * in `level_2.csv`, and PARTY_SIDEBAR_IDS further down this file. They were
 * `we_the_citizens_r` / `we_the_citizens_d` until the 2026-08-17 rename; any
 * surviving long-form key is stale and resolves to nothing.
 */
export const PARTY_KEYS = ["r", "d", "l", "s"] as const;

const CSV_AREAS = readCsvAreas();

for (const key of PARTY_KEYS) {
  if (!CSV_AREAS.some((a) => a.key === key)) {
    throw new Error(
      `internal/nav.ts: level_2.csv has no row for the party front door "${key}". ` +
        `Every Level 2 area, including the party editions, must be registered there.`,
    );
  }
}

/** Every content area from level_2.csv, in nav_order, party editions excluded. */
export const LEVEL_2: Level2[] = CSV_AREAS.filter(
  (a) => !PARTY_KEYS.includes(a.key as (typeof PARTY_KEYS)[number]),
).map((a) => ({ ...a, subLabel: SUB_LABELS[a.key] ?? "" }));

/* ------------------------------------------------------------------ *
 * The four party front doors
 * ------------------------------------------------------------------ */

export type Party = Level2 & {
  /** Single-letter edition code, per we_citizens/pm/party_front_doors.mdx §3.1. */
  edition: "R" | "D" | "L" | "S";
  /** The public front-door domain for this edition. */
  domain: string;
};

/**
 * The four party editions.
 *
 * FOUR DOORS, FOUR AUDIENCES. R is Republicans, D is Democrats, L is
 * Libertarians, S is Democratic Socialists. That is the whole mapping, and it is
 * the only thing the four entries below have in common.
 *
 * THERE IS NO MIRROR RULE AND NO PAIRING. The doors were paired once — R with D
 * on a "partisan axis", L with S on an "economic axis" — and every door was
 * required to be its partner's reflection with the label swapped. That rule was
 * REMOVED on 2026-08-21. No door is another door's mirror, no door needs a
 * partner to exist, and a change to one door creates no obligation to any other.
 * Each edition's content is decided by its own marketing/messaging file
 * (republicans.md, democrats.md, libertarians.md, socialism.md) and by nothing
 * else.
 *
 * The four entries live here rather than being read out of level_2.csv's
 * ordering because they are pinned top-level navbar items, not part of the
 * ordered reading path. Their rows are still in level_2.csv so the registry
 * stays complete, and the loop above fails the build if any of the four is
 * missing from it.
 */
export const PARTIES: Party[] = [
  {
    key: "r",
    title: "We The Citizens R",
    subLabel: "Republicans",
    order: 31,
    // The four doors are `primary: false` in level_2.csv — they are not one of
    // the movement's arguments, they are four ways in. The footer carries them
    // in their own dedicated column (see footerColumns), never in the primary list.
    primary: false,
    edition: "R",
    domain: "https://wecitizensr.com",
  },
  {
    key: "d",
    title: "We The Citizens D",
    subLabel: "Democrats",
    order: 32,
    // The four doors are `primary: false` in level_2.csv — they are not one of
    // the movement's arguments, they are four ways in. The footer carries them
    // in their own dedicated column (see footerColumns), never in the primary list.
    primary: false,
    edition: "D",
    domain: "https://wecitizensd.com",
  },
  {
    key: "l",
    title: "We The Citizens L",
    subLabel: "Libertarians",
    order: 33,
    // The four doors are `primary: false` in level_2.csv — they are not one of
    // the movement's arguments, they are four ways in. The footer carries them
    // in their own dedicated column (see footerColumns), never in the primary list.
    primary: false,
    edition: "L",
    domain: "https://wecitizensl.com",
  },
  {
    key: "s",
    title: "We The Citizens S",
    subLabel: "Democratic Socialists",
    order: 34,
    // The four doors are `primary: false` in level_2.csv — they are not one of
    // the movement's arguments, they are four ways in. The footer carries them
    // in their own dedicated column (see footerColumns), never in the primary list.
    primary: false,
    edition: "S",
    domain: "https://wecitizenssocialism.com",
  },
];

/**
 * The party front doors that get their own button in the top bar.
 *
 * The bar carries R and D. L and S were taken off it on 2026-08-17: four party
 * buttons plus the site links plus the app CTA left the row with nothing to
 * give, and the two smaller doors were the ones paying for it. They are not
 * demoted — both are still full Level 2 areas, both are listed under "Party
 * front doors" in the "More" menu and in the footer, and their overview pages
 * hand the visitor WeCitizensL.com / WeCitizensSocialism.com the same way the
 * bar button did.
 *
 * This list is a WIDTH decision, nothing more. It used to be constrained to
 * "only ever a whole pair" by the mirror rule; that rule is gone, so any subset
 * of the four may sit on the bar. Re-check the width budget in
 * internal/css/custom.css ("Fitting the bar") before adding one.
 */
export const TOP_BAR_PARTY_KEYS = ["r", "d"] as const;

/** The party front doors pinned to the top bar, in order. */
const TOP_BAR_PARTIES = PARTIES.filter((p) =>
  TOP_BAR_PARTY_KEYS.includes(p.key as (typeof TOP_BAR_PARTY_KEYS)[number]),
);

/** Every Level 2 area on the site, party front doors first. */
export const ALL_LEVEL_2: Level2[] = [...PARTIES, ...LEVEL_2];

/** Route to a Level 2 area's front page. Every area is fronted by `overview.mdx`. */
export function overviewPath(key: string): string {
  return `${DOCS_BASE}/${key}/overview`;
}

function byKey(key: string): Level2 {
  const found = ALL_LEVEL_2.find((a) => a.key === key);
  if (!found) {
    throw new Error(
      `internal/nav.ts: unknown Level 2 key "${key}". ` +
        `Add a row to level_2.csv (and a site/docs/${key}/overview.mdx) first.`,
    );
  }
  return found;
}

/* ------------------------------------------------------------------ *
 * Groupings
 * ------------------------------------------------------------------ */

/** Groups for the "More" mega-menu. Must cover every CSV key exactly once. */
export const MENU_GROUPS: { title: string; keys: string[] }[] = [
  {
    title: "Start here",
    keys: [
      "start_here",
      "the_problem",
      "congress_for_citizens",
      "non_partisan_site",
      "the_movement",
      "how_it_works",
      "get_started",
      "four_doors",
      "videos",
    ],
  },
  {
    title: "The standard, and the law",
    keys: [
      "social_contract",
      "american_ethics",
      "problems",
      "laws",
      "problem_laws",
      "fix_laws",
      "good_bills",
      "good_laws",
    ],
  },
  {
    title: "What has been captured",
    keys: [
      "rigged_economy",
      "deep_state",
      "us_intelligence",
      "foreign_intelligence",
      "influencers",
      "election_integrity",
      "no_forever_wars",
      "no_social_credit",
    ],
  },
  {
    title: "The people",
    keys: [
      "replace_incumbents",
      "politicians",
      "legacy_politicians",
      "new_politicians",
      "voting_records",
      "qualifications",
    ],
  },
  { title: "The awards", keys: ["monkey", "llama", "flamingo"] },
  { title: "The four pillars", keys: ["decisions", "values", "evidence"] },
  {
    title: "Citizens",
    keys: ["communities", "take_action", "conferences", "karma", "meritocracy", "trust_scores"],
  },
  { title: "In the open", keys: ["open_data", "ai", "repos"] },
  { title: "The software", keys: ["features"] },
];

/**
 * The footer columns — THE PRIMARY AREAS ONLY.
 *
 * The footer used to be a second copy of the "More" menu: every one of the
 * forty-odd Level 2 areas, in six tall columns. That is a site map, not a
 * footer. The bottom of a page is the last thing a visitor reads, and what
 * belongs there is the short list of things the movement actually stands for —
 * which is exactly what the `primary` column of level_2.csv already records.
 *
 * So every key below is `primary: true` in the CSV, and the guard underneath
 * fails the build if that ever stops being true in either direction: a primary
 * area missing from the footer, or a non-primary area sneaking into it. The
 * non-primary areas are not demoted — every one of them is still in the "More"
 * menu, still in the left bar, and still linked from the primary overview pages
 * that lead to them.
 *
 * The four party front doors and the legal / account links are NOT in this list.
 * They are not areas, and they get their own columns in `footerColumns()`.
 */
const FOOTER_GROUPS: { title: string; keys: string[] }[] = [
  {
    title: "The Movement",
    keys: ["congress_for_citizens", "non_partisan_site", "four_doors"],
  },
  {
    title: "The Law",
    keys: ["american_ethics", "problem_laws", "good_bills"],
  },
  {
    title: "The Capture",
    keys: [
      "rigged_economy",
      "deep_state",
      "us_intelligence",
      "foreign_intelligence",
      "influencers",
      "election_integrity",
      "no_forever_wars",
      "no_social_credit",
    ],
  },
  {
    title: "The People",
    keys: ["replace_incumbents", "qualifications"],
  },
  {
    title: "Citizens",
    keys: ["decisions", "communities", "take_action", "conferences", "karma", "trust_scores"],
  },
  { title: "In The Open", keys: ["open_data", "ai", "repos"] },
];

/**
 * Fail the build when level_2.csv and the groupings above disagree.
 *
 * This is the guard that keeps "the top bar shows all the Level 2s" honest. A
 * new CSV row that nobody filed into a group would otherwise vanish silently
 * from the More menu and the footer.
 *
 * `universe` is the set of CSV keys the group list is supposed to cover exactly:
 * every area for the menu, and only the `primary: true` areas for the footer.
 * Checking the footer against the primary set rather than against all of them is
 * the whole point — it makes "the footer carries the primary areas and nothing
 * else" a build error instead of a convention, in BOTH directions. Flip
 * `primary` in level_2.csv and the build tells you which footer group to edit.
 */
function assertGroupsCoverCsv(
  label: string,
  groups: { title: string; keys: string[] }[],
  universe: Level2[],
): void {
  const grouped = groups.flatMap((g) => g.keys);
  const seen = new Set<string>();
  const dupes = grouped.filter((k) => (seen.has(k) ? true : (seen.add(k), false)));
  const csvKeys = universe.map((a) => a.key);
  const missing = csvKeys.filter((k) => !seen.has(k));
  const unknown = grouped.filter((k) => !csvKeys.includes(k));
  // Named apart from `unknown` because it is a different mistake with a
  // different fix: the key IS a real area, it just does not belong in this
  // footer. Saying so beats "not in level_2.csv", which sends the reader to the
  // wrong file.
  const known = LEVEL_2.map((a) => a.key);
  const notInUniverse = unknown.filter((k) => known.includes(k));

  const problems = [
    missing.length && `not in any ${label} group: ${missing.join(", ")}`,
    notInUniverse.length &&
      `in a ${label} group but not marked primary in level_2.csv: ${notInUniverse.join(", ")}`,
    unknown.filter((k) => !known.includes(k)).length &&
      `in a ${label} group but not in level_2.csv: ${unknown
        .filter((k) => !known.includes(k))
        .join(", ")}`,
    dupes.length && `in more than one ${label} group: ${dupes.join(", ")}`,
  ].filter(Boolean);

  if (problems.length) {
    throw new Error(
      `internal/nav.ts: level_2.csv and the ${label} groups are out of sync — ` +
        problems.join("; ") +
        `. Fix the group lists in internal/nav.ts.`,
    );
  }
}

/** The areas the footer is built from — `primary: true` in level_2.csv. */
const PRIMARY_LEVEL_2: Level2[] = LEVEL_2.filter((a) => a.primary);

assertGroupsCoverCsv("menu", MENU_GROUPS, LEVEL_2);
assertGroupsCoverCsv("footer", FOOTER_GROUPS, PRIMARY_LEVEL_2);

/* ------------------------------------------------------------------ *
 * Navbar builders
 * ------------------------------------------------------------------ */

/** A non-link heading rendered inside a dropdown menu. */
function menuHeading(text: string, className = "wcMenuHeading") {
  return {
    type: "html" as const,
    className,
    value: `<span>${text}</span>`,
  };
}

/**
 * The two site links that live in the top bar on a wide screen, repeated here
 * so they stay reachable once CSS folds them out of the bar below 1380px.
 * `wcMoreFolded` is the switch: hidden in the menu on wide screens, shown in the
 * menu on narrow ones. See internal/css/custom.css → "Fitting the bar".
 *
 * Order matches the top bar: Charter, then About Us.
 */
const FOLDED_SITE_LINKS = [
  menuHeading("This site", "wcMenuHeading wcMoreFolded"),
  {
    to: "/intro",
    label: "Charter",
    className: "wcMenuLink wcMoreFolded",
  },
  {
    to: "/about",
    label: "About Us",
    className: "wcMenuLink wcMoreFolded",
  },
];

/**
 * Movement pages that used to live in the old "More" dropdown. Always visible
 * in the mega-menu (no wcMoreFolded), because they have no top-bar duplicate.
 */
const MOVEMENT_PAGE_LINKS = [
  menuHeading("This movement"),
  { to: "/#agenda", label: "The Agenda", className: "wcMenuLink" },
  { to: "/#doors", label: "The Four Doors", className: "wcMenuLink" },
  { to: "/board", label: "Founding Board", className: "wcMenuLink" },
  menuHeading("1,000 Bonhoeffers"),
  {
    to: "/dietrich-bonhoeffers",
    label: "Dietrich Bonhoeffer",
    className: "wcMenuLink",
  },
  {
    to: "/bonhoeffer-criteria",
    label: "Bonhoeffer Criteria",
    className: "wcMenuLink",
  },
  {
    to: "/politician-challengers",
    label: "Politician Challengers",
    className: "wcMenuLink",
  },
];

/**
 * One row in the "More" menu: the Level 2 title alone, linking to that area's
 * `overview.mdx`.
 *
 * Deliberately no `subLabel` — the menu is a flat list of destinations, not a
 * place to explain them. The one-liner for an area belongs on the area's own
 * overview page, and the descriptive text under every row made a thirty-item
 * menu hard to scan. Its copy still lives in SUB_LABELS above for reuse.
 */
function menuLink(key: string) {
  const area = byKey(key);
  return {
    to: overviewPath(area.key),
    label: area.title,
    className: "wcMenuLink",
  };
}

/**
 * One top-level navbar item per TOP-BAR party front door — a plain
 * "Republicans" / "Democrats" button that opens that edition's public domain in
 * a new tab.
 *
 * Not a dropdown, and no "We The Citizens" line above the party name: the top
 * bar hands the visitor straight to WeCitizensR.com or WeCitizensD.com. The
 * internal overview pages for all four editions stay reachable from the "More"
 * menu and the footer.
 *
 * WIDTH BUDGET. The bar carries two party buttons, which is what the 1380px
 * fold point in internal/css/custom.css ("Fitting the bar") was sized for. It
 * briefly carried four; L and S came back off on 2026-08-17 because two more
 * buttons cost roughly 230px and pushed the fold point to 1610px, folding the
 * site links out of the bar on ordinary laptop screens. Adding a pair back
 * means re-doing that budget — see TOP_BAR_PARTY_KEYS.
 */
export function partyNavbarItems() {
  return TOP_BAR_PARTIES.map((party) => ({
    href: party.domain,
    label: party.subLabel,
    target: "_blank",
    rel: "noopener noreferrer",
    position: "left" as const,
    className: `wcPartyNav wcPartyNav--${party.edition.toLowerCase()}`,
  }));
}

/**
 * The "More ⌄" mega-menu: the list of Level 2 areas on the site, grouped, each
 * linking to that area's `overview.mdx`. Titles only — no per-area description
 * lines and no Level 3 pages; those live on the area's own overview page.
 * Docusaurus draws the chevron on any dropdown.
 */
export function moreNavbarItem() {
  return {
    type: "dropdown" as const,
    label: "More",
    position: "left" as const,
    className: "wcMoreNav",
    items: [
      ...FOLDED_SITE_LINKS,
      menuHeading("Party front doors"),
      ...PARTIES.map((p) => ({
        to: overviewPath(p.key),
        label: p.title,
        className: "wcMenuLink",
      })),
      ...MENU_GROUPS.flatMap((group) => [
        menuHeading(group.title),
        ...group.keys.map(menuLink),
      ]),
      ...MOVEMENT_PAGE_LINKS,
    ],
  };
}

/* ------------------------------------------------------------------ *
 * Footer builders
 * ------------------------------------------------------------------ */

function footerLink(key: string) {
  const area = byKey(key);
  return { label: area.title, to: overviewPath(area.key) };
}

/**
 * The paired We The Citizens web app. THE FOOTER'S ONLY CROSS-HOST LINKS besides
 * the four party `.com` doors, and the reason this constant is here rather than
 * only in docusaurus.config.ts: "Create account" and "Sign in" are two routes of
 * the app, not two pages of this website, and a visitor who reaches the bottom
 * of wethecitizens.io with nowhere to sign up has read the whole argument and
 * been handed no way to act on it.
 */
const WEBAPP_URL = "https://app.WeTheCitizens.io";

/**
 * Footer columns, built from the same registry the navbar uses.
 *
 * WHAT THE FOOTER CARRIES, and nothing else:
 *   1. the four party front doors — the `.com` domain AND that door's page here;
 *   2. the PRIMARY Level 2 areas, grouped (FOOTER_GROUPS, guarded above);
 *   3. Terms of Service and Privacy Policy;
 *   4. Create account and Sign in, on app.WeTheCitizens.io.
 *
 * Everything else that used to be down here — the non-primary areas, About Us,
 * the Founding Board, the blog — is reachable from the top bar, the "More" menu
 * and the pages themselves. The footer is the movement's short list, not a
 * second site map.
 */
export function footerColumns() {
  return [
    {
      title: "Party Front Doors",
      className: "wcFooterParties",
      items: PARTIES.flatMap((party) => [
        { label: `${party.title} — ${party.subLabel}`, to: overviewPath(party.key) },
        { label: party.domain.replace("https://", ""), href: party.domain },
      ]),
    },
    ...FOOTER_GROUPS.map((group) => ({
      title: group.title,
      items: group.keys.map(footerLink),
    })),
    {
      title: "We The Citizens",
      items: [
        // The two account routes of the app — signup.mdx §1: `/signup` is the
        // front door and `/signin` is one of its aliases, so both are real
        // addresses and neither needs a `?next=` from here (a visitor arriving
        // from the website has no in-app page to be returned to yet).
        { label: "Create account", href: `${WEBAPP_URL}/signup` },
        { label: "Sign in", href: `${WEBAPP_URL}/signin` },
        { label: "Terms of Service", to: "/legal/terms" },
        { label: "Privacy Policy", to: "/legal/privacy" },
      ],
    },
  ];
}

/**
 * Footer column titles that are themselves links.
 *
 * Docusaurus's footer schema has no link target on a column header, so the
 * swizzled `src/theme/Footer/Links/MultiColumn` needs this map. It is a Node-side
 * value that a browser component has to read, so it crosses over through
 * `siteConfig.customFields` — see `clientNavData()`.
 *
 * Every target is a PRIMARY area, for the same reason the columns are: a column
 * header is a link like any other, and one pointing at a non-primary overview
 * page would put back through the title exactly what the columns just took out.
 */
function footerColumnLinks(): Record<string, string> {
  return {
    "Party Front Doors": overviewPath(PARTIES[0].key),
    "The Movement": overviewPath("congress_for_citizens"),
    "The Law": overviewPath("problem_laws"),
    "The Capture": overviewPath("rigged_economy"),
    "The People": overviewPath("replace_incumbents"),
    Citizens: overviewPath("communities"),
    "In The Open": overviewPath("open_data"),
    "We The Citizens": "/",
  };
}

/* ------------------------------------------------------------------ *
 * The three left bars
 * ------------------------------------------------------------------ */

/**
 * This site has exactly five left bars, and they are declared here so the four
 * party editions can never drift apart:
 *
 *   mainSidebar         — the whole site. A flat list of Level 2 areas.
 *   republicanSidebar   — everything under site/docs/r/
 *   democratSidebar     — everything under site/docs/d/
 *   libertarianSidebar  — everything under site/docs/l/
 *   socialistSidebar    — everything under site/docs/s/
 *
 * The party bars exist because those four areas are front doors onto their own
 * hierarchies, not stops on the main reading path. A visitor who arrived at
 * WeCitizensR.com should see the R edition's own Level 2s in the left bar, not
 * the thirty areas of the parent site — and the same is true of a visitor who
 * arrived at WeCitizensD.com, WeCitizensL.com or WeCitizensSocialism.com.
 *
 * All four party bars are generated by one function from one shape in
 * internal/sidebars.ts so that adding a door cannot forget to add its bar. That
 * is wiring, not symmetry — each bar is autogenerated from its own directory
 * tree, so the four doors carry whatever areas they carry and are expected to
 * differ.
 *
 * Every bar is drawn by src/theme/DocSidebarItem/Category, which renders a
 * category as a single link to its own page: no chevrons, no nesting, no indents.
 */
export const MAIN_SIDEBAR_ID = "mainSidebar";

/**
 * Sidebar id for a party edition. One of the THREE PLACES that must agree for a
 * front door to build at all — the other two being the directory name under
 * site/docs/ and the `level_2_key` column in level_2.csv.
 */
export const PARTY_SIDEBAR_IDS: Record<string, string> = {
  r: "republicanSidebar",
  d: "democratSidebar",
  l: "libertarianSidebar",
  s: "socialistSidebar",
};

/** True when a generated sidebar item lives entirely inside a party area. */
function isPartyAreaItem(item: unknown): boolean {
  const ids: string[] = [];
  const walk = (it: any): void => {
    if (!it || typeof it !== "object") return;
    if (it.type === "doc" && typeof it.id === "string") ids.push(it.id);
    if (it.type === "category") {
      if (it.link?.type === "doc" && typeof it.link.id === "string") {
        ids.push(it.link.id);
      }
      (it.items ?? []).forEach(walk);
    }
  };
  walk(item);
  return (
    ids.length > 0 &&
    ids.every((id) => PARTY_KEYS.some((key) => id.startsWith(`${key}/`)))
  );
}

/**
 * `docs.sidebarItemsGenerator` for docusaurus.config.ts.
 *
 * The main sidebar is autogenerated from the whole `site/docs` tree, which would
 * otherwise pull the two party areas into it as well — and a doc that sits in two
 * sidebars has no single left bar to render. So the party areas are lifted out of
 * the ROOT autogenerated slice here; `internal/sidebars.ts` then autogenerates
 * each of them into its own sidebar. Nothing else is filtered.
 */
export async function docsSidebarItemsGenerator(arg: any): Promise<any[]> {
  const { defaultSidebarItemsGenerator, ...args } = arg;
  const items = await defaultSidebarItemsGenerator(args);
  if (args.item?.dirName !== ".") {
    return items;
  }
  return items.filter((item: unknown) => !isPartyAreaItem(item));
}

/**
 * Everything the browser needs from this Node-only module. Spread into
 * `customFields` in docusaurus.config.ts; read with
 * `useDocusaurusContext().siteConfig.customFields`.
 */
export function clientNavData() {
  return {
    footerColumnLinks: footerColumnLinks(),
    // "/d/" -> "Democrats", one per party front door. Read by
    // src/theme/DocItem/Metadata to name the door in each door page's search
    // title and description, so the four doors' pages never share one.
    partyAudiences: Object.fromEntries(
      PARTIES.map((p) => [`/${p.key}/`, p.subLabel]),
    ),
  };
}
