import { Injectable, UnauthorizedException } from "@nestjs/common";
// biome-ignore lint/style/useImportType: Nest reads the constructor at runtime.
import { ConfigService } from "@nestjs/config";
import { z } from "zod";

const claims = z.object({
  sub: z.uuid(),
  role: z.enum(["authenticated", "admin", "user"]),
});

// Vercel runs Nest as CommonJS. Keep the ESM import native and cache the JWKS client.
const jose = import("jose");

async function loadVerifier(url: URL) {
  const { createRemoteJWKSet, jwtVerify } = await jose;
  return { keys: createRemoteJWKSet(url), jwtVerify };
}

@Injectable()
export class AuthService {
  private readonly issuer: string;
  private readonly verifier: ReturnType<typeof loadVerifier>;

  constructor(config: ConfigService) {
    const url = config.getOrThrow<string>("NEON_AUTH_BASE_URL");
    this.issuer = new URL(url).origin;
    this.verifier = loadVerifier(new URL(`${url}/.well-known/jwks.json`));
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
