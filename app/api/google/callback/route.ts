// Step 2: Google sends us back here. We swap the code for a long-lasting "refresh token" and hand it to the
// browser in the address fragment (#…), which never reaches any server log. The app then keeps it on this computer.
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const url = new URL(req.url);
  const code = url.searchParams.get("code");
  const back = (frag: string) => Response.redirect(`${url.origin}/#/instellings?${frag}`, 302);
  if (!code) return back(`ytfout=${encodeURIComponent(url.searchParams.get("error") || "geen kode")}`);
  const r = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code,
      client_id: process.env.GOOGLE_CLIENT_ID || "",
      client_secret: process.env.GOOGLE_CLIENT_SECRET || "",
      redirect_uri: `${url.origin}/api/google/callback`,
      grant_type: "authorization_code",
    }),
  });
  const d = (await r.json().catch(() => ({}))) as { refresh_token?: string; error_description?: string; error?: string };
  if (!d.refresh_token) return back(`ytfout=${encodeURIComponent(d.error_description || d.error || "geen token nie")}`);
  return back(`yt=${encodeURIComponent(d.refresh_token)}`);
}
