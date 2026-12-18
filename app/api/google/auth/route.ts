// Step 1 of linking YouTube: send the channel owner to Google's sign-in page.
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const id = process.env.GOOGLE_CLIENT_ID;
  if (!id) return new Response("GOOGLE_CLIENT_ID ontbreek op Vercel.", { status: 500 });
  const origin = new URL(req.url).origin;
  const p = new URLSearchParams({
    client_id: id,
    redirect_uri: `${origin}/api/google/callback`,
    response_type: "code",
    access_type: "offline",
    prompt: "consent select_account",
    include_granted_scopes: "true",
    scope: "https://www.googleapis.com/auth/yt-analytics.readonly https://www.googleapis.com/auth/youtube.readonly",
  });
  return Response.redirect(`https://accounts.google.com/o/oauth2/v2/auth?${p}`, 302);
}
