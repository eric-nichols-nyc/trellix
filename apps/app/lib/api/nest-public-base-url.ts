/** Browser-visible Nest origin or protected preview rewrite; pair with `Authorization: Bearer` from `getToken()`. */
export function nestPublicBaseUrl(): string {
  const raw = process.env.NEXT_PUBLIC_API_URL;
  if (!raw?.trim()) {
    throw new Error(
      "NEXT_PUBLIC_API_URL is not set (Nest base URL, e.g. http://localhost:3001)"
    );
  }
  return raw.endsWith("/") ? raw.slice(0, -1) : raw;
}
