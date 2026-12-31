import { Injectable, UnauthorizedException } from "@nestjs/common";
// biome-ignore lint/style/useImportType: Nest reads the constructor at runtime.
import { ConfigService } from "@nestjs/config";
import { z } from "zod";

const claims = z.object({
  sub: z.uuid(),
  role: z.enum(["authenticated", "admin", "user"]),
});

// Vercel runs Nest as CommonJS. Keep the ESM import native and cache each JWKS client.
const jose = import("jose");

async function loadVerifier(url: URL) {
  const { createRemoteJWKSet, jwtVerify } = await jose;
  return { keys: createRemoteJWKSet(url), jwtVerify };
}

@Injectable()
export class AuthService {
  private readonly issuer: string;
  private readonly verifier: ReturnType<typeof loadVerifier>;

  private readonly legacy?: {
    issuer: string;
    origin: string;
    verifier: ReturnType<typeof loadVerifier>;
  };

  constructor(config: ConfigService) {
    const url = config.getOrThrow<string>("NEON_AUTH_BASE_URL");
    const issuer = config.get<string>("LEGACY_ISSUER");
    const origin = config.get<string>("LEGACY_ORIGIN");
    if (issuer && origin) {
      this.legacy = {
        issuer,
        origin,
        verifier: loadVerifier(new URL("/.well-known/jwks.json", issuer)),
      };
    }
    this.issuer = new URL(url).origin;
    this.verifier = loadVerifier(new URL(`${url}/.well-known/jwks.json`));
  }

  // Only the account-link route accepts this second proof. It never grants API access.
  async verifyLegacy(token: string) {
    if (!this.legacy) {
      throw new UnauthorizedException("Account linking is disabled");
    }
    try {
      const { keys, jwtVerify } = await this.legacy.verifier;
      const { payload } = await jwtVerify(token, keys, {
        issuer: this.legacy.issuer,
        algorithms: ["RS256"],
        requiredClaims: ["exp", "nbf", "iat", "sub", "sid", "azp"],
        maxTokenAge: "2m",
      });
      return z
        .object({
          azp: z.literal(this.legacy.origin),
          sub: z.string().startsWith("user_"),
          sid: z.string().min(1),
          sts: z.literal("active").optional(),
          act: z.never().optional(),
        })
        .parse(payload).sub;
    } catch {
      throw new UnauthorizedException(
        "Refresh your previous sign-in and try again"
      );
    }
  }

  async verify(token: string): Promise<string> {
    try {
      const { keys, jwtVerify } = await this.verifier;
      const { payload } = await jwtVerify(token, keys, {
        algorithms: ["EdDSA"],
        issuer: this.issuer,
        audience: this.issuer,
        requiredClaims: ["exp", "sub", "iat"],
      });
      return claims.parse(payload).sub;
    } catch {
      throw new UnauthorizedException("Invalid or expired session");
    }
  }
}
