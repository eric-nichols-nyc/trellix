// Local Neon stand-in for the disposable Playwright run. Nest still verifies
// signed tokens and provisions both owners through the normal auth guard.
import { readFileSync } from "node:fs";
import { createServer } from "node:https";
import { exportJWK, generateKeyPair, SignJWT } from "jose";

const { privateKey, publicKey } = await generateKeyPair("EdDSA");
const keys = [{ ...(await exportJWK(publicKey)), kid: "trial", alg: "EdDSA" }];
const { origin, port } = new URL(process.env.NEON_AUTH_BASE_URL);
const now = new Date();
const dates = { createdAt: now, updatedAt: now };
const tls = {
  key: readFileSync(process.argv[2]),
  cert: readFileSync(process.env.NODE_EXTRA_CA_CERTS),
};

createServer(tls, async (req, res) => {
  res.setHeader("Content-Type", "application/json");
  if (req.url === "/auth/.well-known/jwks.json") {
    return res.end(JSON.stringify({ keys }));
  }
  const id = [process.env.TRIAL_OWNER, process.env.TRIAL_OTHER].find((value) =>
    req.headers.cookie?.includes(`session_token=${value}`)
  );
  if (!id) {
    return res.end("null");
  }
  if (req.url?.startsWith("/auth/get-session")) {
    const user = {
      id,
      name: "Trial Owner",
      email: `${id}@example.invalid`,
      ...dates,
    };
    const session = {
      id,
      userId: id,
      ...dates,
      expiresAt: new Date(Date.now() + 3_600_000),
    };
    return res.end(JSON.stringify({ user, session }));
  }
  if (req.url?.startsWith("/auth/token")) {
    const token = await new SignJWT({ role: "authenticated" })
      .setProtectedHeader({ alg: "EdDSA", kid: "trial" })
      .setSubject(id)
      .setIssuer(origin)
      .setAudience(origin)
      .setIssuedAt()
      .setExpirationTime("5m")
      .sign(privateKey);
    return res.end(JSON.stringify({ token }));
  }
  res.writeHead(404).end("null");
}).listen(Number(port), "127.0.0.1");
