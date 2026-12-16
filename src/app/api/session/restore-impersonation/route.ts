import { cookies } from "next/headers";

const SESSION_COOKIE = "hrms_session";
const SUPERADMIN_SESSION_COOKIE = "hrms_superadmin_session";

export async function POST(): Promise<Response> {
  const cookieStore = await cookies();
  const originalToken = cookieStore.get(SUPERADMIN_SESSION_COOKIE)?.value;
  if (!originalToken) {
    cookieStore.delete(SESSION_COOKIE);
    return Response.json({ message: "The original superadmin session is no longer available." }, { status: 401 });
  }

  cookieStore.set(SESSION_COOKIE, originalToken, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 3600,
  });
  cookieStore.delete(SUPERADMIN_SESSION_COOKIE);
  return Response.json({ success: true });
}
