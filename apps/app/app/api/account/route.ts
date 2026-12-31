import { NextResponse } from "next/server";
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
    if (response.status === 409) {
      return NextResponse.json(
        {
          error:
            "Account deletion blocked. Check for connected roadmap boards.",
        },
        { status: 409 }
      );
    }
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
