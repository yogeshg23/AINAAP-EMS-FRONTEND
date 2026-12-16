import { cookies } from "next/headers";
import { PROFILE_PHOTO_CONTENT_TYPES, type ProfilePhotoRouteContext } from "./types";

const SESSION_COOKIE = "hrms_session";
const PHOTO_FILENAME_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\.(jpg|jpeg|png|webp)$/i;

export async function GET(_request: Request, context: ProfilePhotoRouteContext): Promise<Response> {
  const { filename } = await context.params;
  if (!PHOTO_FILENAME_PATTERN.test(filename)) {
    return Response.json({ message: "Profile photo not found" }, { status: 404 });
  }

  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;
  if (!token) return Response.json({ message: "Authentication required" }, { status: 401 });

  const backendApiUrl = process.env["BACKEND_API_URL"] || "http://localhost:3001/api";
  let backendOrigin: string;
  try {
    backendOrigin = new URL(backendApiUrl).origin;
  } catch {
    return Response.json({ message: "Profile photo service is misconfigured" }, { status: 500 });
  }
  const extension = filename.split(".").at(-1)?.toLowerCase() ?? "";
  const contentType = PROFILE_PHOTO_CONTENT_TYPES[extension];
  if (!contentType) return Response.json({ message: "Profile photo not found" }, { status: 404 });

  try {
    const upstream = await fetch(`${backendOrigin}/uploads/profile-photos/${encodeURIComponent(filename)}`, {
      headers: { Authorization: `Bearer ${token}`, Accept: contentType },
      cache: "no-store",
    });
    if (!upstream.ok) {
      return Response.json({ message: "Profile photo not found" }, { status: upstream.status });
    }

    return new Response(await upstream.arrayBuffer(), {
      status: 200,
      headers: {
        "Content-Type": contentType,
        "Cache-Control": "private, max-age=3600",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch {
    return Response.json({ message: "Unable to load the profile photo" }, { status: 502 });
  }
}
