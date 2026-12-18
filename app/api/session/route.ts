import { isAuthed } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  return Response.json({
    authed: isAuthed(req),
    configured: Boolean(process.env.APP_PASSWORD && process.env.GROQ_API_KEY),
  });
}
