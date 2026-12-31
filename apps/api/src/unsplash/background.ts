import { z } from "zod";

// Validate the optional photo separately so a bad query never discards the board.
const searchSchema = z
  .string()
  .trim()
  .min(2)
  .max(60)
  .regex(/^[a-zA-Z]+(?:[ -][a-zA-Z]+){0,5}$/);

const photoSchema = z.object({
  id: z.string().regex(/^[\w-]+$/),
  width: z.number().positive(),
  height: z.number().positive(),
  urls: z.object({ regular: z.url(), small: z.url().optional() }),
  user: z.object({
    username: z.string().regex(/^[\w-]{1,64}$/),
    name: z.string().trim().min(1).max(120),
  }),
  links: z.object({ download_location: z.url() }),
});

function parsePhoto(value: unknown, cover: boolean) {
  const parsed = photoSchema.safeParse(value);
  if (!parsed.success) {
    return;
  }
  const { id, width, height, urls, user, links } = parsed.data;
  const image = new URL(cover && urls.small ? urls.small : urls.regular);
  const download = new URL(links.download_location);
  if (
    width <= height ||
    image.origin !== "https://images.unsplash.com" ||
    image.username ||
    image.password ||
    download.origin !== "https://api.unsplash.com" ||
    download.username ||
    download.password ||
    download.pathname !== `/photos/${id}/download`
  ) {
    return;
  }
  // Keep credit with the image across reloads. URL fragments never reach the CDN.
  image.hash = new URLSearchParams({
    unsplash: user.username,
    name: user.name,
  }).toString();
  return { id, image: image.href, path: image.pathname, download };
}

async function request(url: URL, signal: AbortSignal) {
  return await fetch(url, {
    headers: {
      Authorization: `Client-ID ${process.env.UNSPLASH_ACCESS_KEY?.trim()}`,
    },
    redirect: "error",
    signal,
  });
}

type Photo = NonNullable<ReturnType<typeof parsePhoto>>;

async function searchPhotos(
  query: string,
  cover: boolean,
  signal: AbortSignal
): Promise<Photo[]> {
  const url = new URL("https://api.unsplash.com/search/photos");
  url.search = new URLSearchParams({
    query,
    orientation: "landscape",
    content_filter: "high",
    per_page: "3",
  }).toString();
  try {
    const response = await request(
      url,
      AbortSignal.any([signal, AbortSignal.timeout(2500)])
    );
    if (!response.ok) {
      return [];
    }
    const { results } = z
      .object({ results: z.array(z.unknown()).max(3) })
      .parse(await response.json());
    return results
      .map((value) => parsePhoto(value, cover))
      .filter((photo) => photo !== undefined);
  } catch {
    signal.throwIfAborted();
    return [];
  }
}

const maxCovers = 3;

function photoQueries<T extends { coverSearch: string | null }>(
  backgroundSearch: string | null,
  cards: T[],
  report: (stage: "background" | "covers") => void
) {
  const queries = new Map<string, T | null>();
  const background = searchSchema.safeParse(backgroundSearch).data;
  if (background) {
    queries.set(background.toLowerCase(), null);
  }
  const backgroundCount = queries.size;
  for (const card of cards) {
    const query = searchSchema.safeParse(card.coverSearch).data?.toLowerCase();
    if (query && !queries.has(query)) {
      queries.set(query, card);
    }
    if (queries.size === maxCovers + backgroundCount) {
      break;
    }
  }
  if (queries.size) {
    report(queries.size > backgroundCount ? "covers" : "background");
  }
  return queries;
}

// Resolve all photos in one bounded batch. Match by card identity, since titles
// may repeat. Pick in board order so a fast cover cannot steal the background.
export async function findBoardPhotos<T extends { coverSearch: string | null }>(
  backgroundSearch: string | null,
  cards: T[],
  signal: AbortSignal,
  report: (stage: "background" | "covers") => void
) {
  const covers = new Map<T, string>();
  const selections: Photo[] = [];
  let backgroundImage: string | undefined;
  if (!process.env.UNSPLASH_ACCESS_KEY?.trim()) {
    return { backgroundImage, covers, selections };
  }
  const queries = photoQueries(backgroundSearch, cards, report);
  signal.throwIfAborted();
  const results = await Promise.all(
    [...queries].map(async ([query, card]) => ({
      card,
      candidates: await searchPhotos(query, card !== null, signal),
    }))
  );
  signal.throwIfAborted();
  for (const { card, candidates } of results) {
    const photo = candidates.find(
      (candidate) =>
        !selections.some(
          (used) => used.id === candidate.id || used.path === candidate.path
        )
    );
    if (!photo) {
      continue;
    }
    selections.push(photo);
    if (card) {
      covers.set(card, photo.image);
    } else {
      backgroundImage = photo.image;
    }
  }
  return { backgroundImage, covers, selections };
}

// Record only a committed selection. A tracking failure cannot undo a saved board.
export async function recordSelection(photo: Photo) {
  try {
    const response = await request(photo.download, AbortSignal.timeout(1000));
    await response.body?.cancel();
  } catch {
    // Unsplash may be unreachable.
  }
}
