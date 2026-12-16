import { cookies } from "next/headers";

const SESSION_COOKIE = "hrms_session";
const LOGO_FILENAME_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\.(jpg|jpeg|png|webp)$/i;

const LOGO_CONTENT_TYPES: Record<string, string> = {
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
};

type CompanyLogoRouteContext = {
  params: Promise<{ filename: string }>;
};

export async function GET(_request: Request, context: CompanyLogoRouteContext): Promise<Response> {
  const { filename } = await context.params;
  if (!LOGO_FILENAME_PATTERN.test(filename)) {
    return Response.json({ message: "Company logo not found" }, { status: 404 });
  }

  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;
  if (!token) return Response.json({ message: "Authentication required" }, { status: 401 });

  const backendApiUrl = process.env["BACKEND_API_URL"] || "http://localhost:3001/api";
  let backendOrigin: string;
  try {
    backendOrigin = new URL(backendApiUrl).origin;
  } catch {
    return Response.json({ message: "Company logo service is misconfigured" }, { status: 500 });
  }

  const extension = filename.split(".").at(-1)?.toLowerCase() ?? "";
  const contentType = LOGO_CONTENT_TYPES[extension];
  if (!contentType) return Response.json({ message: "Company logo not found" }, { status: 404 });

  try {
    const upstream = await fetch(`${backendOrigin}/uploads/company-logos/${encodeURIComponent(filename)}`, {
      headers: { Authorization: `Bearer ${token}`, Accept: contentType },
      cache: "no-store",
    });
    if (!upstream.ok) {
      return Response.json({ message: "Company logo not found" }, { status: upstream.status });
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
    return Response.json({ message: "Unable to load the company logo" }, { status: 502 });
  }
}
