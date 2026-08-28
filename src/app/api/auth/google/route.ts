import { OAuth2Client } from "google-auth-library";
import { ensureUser } from "@/lib/server/auth";

export const dynamic = "force-dynamic";

// The public OAuth Client ID. For the Google Identity Services ID-token flow
// this is the ONLY credential required on the server (audience check) — no
// client secret is involved, which keeps the flow secure and simple.
const CLIENT_ID =
  process.env.GOOGLE_CLIENT_ID ??
  process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID ??
  "";

/**
 * POST /api/auth/google
 * Body: { credential: string }  // the JWT ID token from Google Identity Services
 *
 * Verifies the token signature + audience against our Client ID, then derives a
 * stable per-account identity from the Google `sub` claim. That identity is used
 * as the workspace key, so signing in with the same Google account on any device
 * / after a reinstall recovers exactly the same data.
 */
export async function POST(req: Request) {
  if (!CLIENT_ID) {
    return Response.json(
      {
        error: "not_configured",
        message:
          "Google Sign-In is not configured. Set NEXT_PUBLIC_GOOGLE_CLIENT_ID.",
      },
      { status: 501 },
    );
  }

  const body = (await req.json().catch(() => ({}))) as { credential?: string };
  const credential = body.credential;
  if (!credential) {
    return Response.json({ error: "missing_credential" }, { status: 400 });
  }

  try {
    const client = new OAuth2Client(CLIENT_ID);
    const ticket = await client.verifyIdToken({
      idToken: credential,
      audience: CLIENT_ID,
    });
    const payload = ticket.getPayload();
    if (!payload || !payload.sub) {
      return Response.json({ error: "invalid_token" }, { status: 401 });
    }

    // Stable identity: prefixed Google subject id.
    const userId = `google_${payload.sub}`;
    await ensureUser(userId, {
      displayName: payload.name || payload.email || "Me",
      email: payload.email,
    });

    return Response.json({
      userId,
      email: payload.email ?? null,
      name: payload.name ?? null,
      picture: payload.picture ?? null,
    });
  } catch (err) {
    console.error("Google verify error:", err);
    return Response.json({ error: "verification_failed" }, { status: 401 });
  }
}
