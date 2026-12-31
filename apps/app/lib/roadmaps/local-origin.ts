// Keep the allowlist independent of Host and any forwarded headers.
const loopback = /^http:\/\/(?:localhost|127\.0\.0\.1|\[::1\]):\d+$/;

export function isLocalRoadmapOrigin(
  value: string | undefined
): value is string {
  if (!(value && loopback.test(value))) {
    return false;
  }
  try {
    return new URL(value).origin === value;
  } catch {
    return false;
  }
}
