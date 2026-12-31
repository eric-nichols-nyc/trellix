import { Injectable, UnauthorizedException } from "@nestjs/common";
// biome-ignore lint/style/useImportType: Nest reads the constructor at runtime.
import { ConfigService } from "@nestjs/config";
import { createRemoteJWKSet, jwtVerify } from "jose";
import { z } from "zod";

const claims = z.object({
  sub: z.uuid(),
  role: z.enum(["authenticated", "admin", "user"]),
});

@Injectable()
export class AuthService {
  private readonly issuer: string;
  private readonly keys: ReturnType<typeof createRemoteJWKSet>;

  private readonly legacy?: {
    issuer: string;
    origin: string;
    keys: ReturnType<typeof createRemoteJWKSet>;
  };

  constructor(config: ConfigService) {
    const url = config.getOrThrow<string>("NEON_AUTH_BASE_URL");
    const issuer = config.get<string>("LEGACY_ISSUER");
    const origin = config.get<string>("LEGACY_ORIGIN");
    if (issuer && origin) {
      this.legacy = {
        issuer,
        origin,
        keys: createRemoteJWKSet(new URL("/.well-known/jwks.json", issuer)),
      };
    }
    this.issuer = new URL(url).origin;
    this.keys = createRemoteJWKSet(new URL(`${url}/.well-known/jwks.json`));
  }

  // Only the account-link route accepts this second proof. It never grants API access.
  async verifyLegacy(token: string) {
    if (!this.legacy) {
      throw new UnauthorizedException("Account linking is disabled");
    }
    try {
      const { payload } = await jwtVerify(token, this.legacy.keys, {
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
      const { payload } = await jwtVerify(token, this.keys, {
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
