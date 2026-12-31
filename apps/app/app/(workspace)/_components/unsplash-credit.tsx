import { cn } from "@repo/design-system/lib/utils";

const referral = "?utm_source=trellix&utm_medium=referral";
const username = /^[\w-]{1,64}$/;

export function isUnsplashPhoto(
  image?: string | null
): image is `https://images.unsplash.com/${string}#unsplash=${string}` {
  return Boolean(
    image?.startsWith("https://images.unsplash.com/") &&
      image.includes("#unsplash=")
  );
}

export function UnsplashCredit({
  image,
  className,
}: {
  image?: string | null;
  className?: string;
}) {
  if (!isUnsplashPhoto(image)) {
    return null;
  }
  const credit = new URLSearchParams(image.slice(image.indexOf("#") + 1));
  const handle = credit.get("unsplash");
  const name = credit.get("name")?.trim();
  if (!(handle && username.test(handle) && name && name.length <= 120)) {
    return null;
  }

  return (
    <span
      className={cn(
        "pointer-events-auto inline-flex max-w-full items-center gap-1 rounded bg-black/65 px-2 py-0.5 text-white text-xs",
        className
      )}
    >
      <a
        className="truncate underline underline-offset-2"
        href={`https://unsplash.com/@${handle}${referral}`}
        rel="noreferrer"
        target="_blank"
        title={`Photo by ${name}`}
      >
        {name}
      </a>
      on
      <a
        className="underline underline-offset-2"
        href={`https://unsplash.com/${referral}`}
        rel="noreferrer"
        target="_blank"
      >
        Unsplash
      </a>
    </span>
  );
}
