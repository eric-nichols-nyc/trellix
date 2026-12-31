import { auth } from "@/lib/auth/server";

export default auth.middleware({
  loginUrl: "/sign-in",
  publicRoutes: ["/", "/sign-in", "/sign-up", "/api/backend-health"],
});

export const config = {
  matcher: [
    "/((?!backend/api/|_next/static|_next/image|favicon.ico|.*\\.[\\w]+$).*)",
    "/api/:path*",
  ],
};
