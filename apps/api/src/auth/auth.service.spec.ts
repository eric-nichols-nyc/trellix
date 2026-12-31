import { UnauthorizedException } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { exportJWK, generateKeyPair, SignJWT } from "jose";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { AuthService } from "./auth.service";

const { publicKeys } = vi.hoisted(() => ({
  publicKeys: new Map<string, object>(),
}));
vi.mock("jose", async (importOriginal) => {
  const jose = await importOriginal<typeof import("jose")>();
  return {
    ...jose,
    createRemoteJWKSet: (url: URL) =>
      jose.createLocalJWKSet({ keys: [publicKeys.get(url.origin) ?? {}] }),
  };
});

const issuer = "https://login.example.test";
const previous = "https://old.example.test";
const origin = "https://app.example.test";
const sub = "dd26b952-55e9-44ff-8126-75f82a471e47";
const key = generateKeyPair("EdDSA");
const oldKey = generateKeyPair("RS256");
const settings = {
  NEON_AUTH_BASE_URL: `${issuer}/db/auth`,
};
let service: AuthService;

beforeAll(async () => {
  publicKeys.set(issuer, await exportJWK((await key).publicKey));
  service = new AuthService(new ConfigService(settings));
});

async function token(changes: Record<string, unknown> = {}) {
  return new SignJWT({
    iss: issuer,
    aud: issuer,
    sub,
    role: "authenticated",
    exp: Math.floor(Date.now() / 1000) + 90,
    ...changes,
  })
    .setProtectedHeader({ alg: "EdDSA" })
    .setIssuedAt()
    .sign((await key).privateKey);
}

async function oldSession() {
  return new SignJWT({
    sid: "sess_test",
    sub: "user_fixture",
    azp: origin,
  })
    .setProtectedHeader({ alg: "RS256" })
    .setIssuer(previous)
    .setNotBefore(0)
    .setIssuedAt()
    .setExpirationTime("1m")
    .sign((await oldKey).privateKey);
}

describe("Better Auth bearer verification", () => {
  it("accepts the configured branch", async () => {
    await expect(service.verify(await token())).resolves.toBe(sub);
  });
  it.each([
    { iss: previous },
    { aud: previous },
    { exp: 0 },
    { exp: undefined },
    { sub: "" },
    { role: "anonymous" },
  ])("rejects invalid claims %j", async (changes) => {
    await expect(service.verify(await token(changes))).rejects.toThrow(
      UnauthorizedException
    );
  });
  it("never grants access using a legacy session", async () => {
    const legacy = await oldSession();
    await expect(service.verify(legacy)).rejects.toThrow(UnauthorizedException);
  });
});
