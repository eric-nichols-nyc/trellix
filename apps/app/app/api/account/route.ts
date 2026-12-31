import { type NextRequest, NextResponse } from "next/server";
import { fetchNest } from "@/lib/api/fetch-nest";
import { getToken } from "@/lib/auth/server";

export async function DELETE(request: Request) {
  if (request.headers.get("origin") !== new URL(request.url).origin) {
    return NextResponse.json(
      { error: "Invalid request origin" },
      { status: 403 }
    );
  }
  try {
    const token = await getToken();
    if (!token) {
      return NextResponse.json({ error: "Sign in again." }, { status: 401 });
    }
    const response = await fetchNest("/api/users/me", {
      method: "DELETE",
      headers: { Authorization: `Bearer ${token}` },
    });
    if (response.ok) {
      return NextResponse.json({ ok: true });
    }
    return NextResponse.json(
      { error: "Account deletion failed." },
      { status: response.status }
    );
  } catch {
    return NextResponse.json(
      { error: "Could not reach the account service." },
      { status: 502 }
    );
  }
}

// During cutover the old and new frontends share a hostname. Keep both proofs server-side.
export async function POST(request: NextRequest) {
  if (request.headers.get("origin") !== request.nextUrl.origin) {
    return NextResponse.json(
      { error: "Invalid request origin" },
      { status: 403 }
    );
  }
  const previous = request.cookies.get("__session")?.value;
  if (!previous) {
    return NextResponse.json(
      { error: "Sign in to the original Trellix app first." },
      { status: 401 }
    );
  }
  const token = await getToken();
  if (!token) {
    return NextResponse.json(
      { error: "Please sign in again." },
      { status: 401 }
    );
  }
  const response = await fetchNest("/api/users/link", {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "X-Legacy-Session": previous },
  });
  if (!response.ok) {
    return NextResponse.json(
      { error: "Couldn’t verify both accounts." },
      { status: response.status }
    );
  }
  return NextResponse.json({ ok: true });
}
