import { cookies } from "next/headers";

export async function POST() {
  const cookieStore = await cookies();
  cookieStore.delete("hrms_session");
  cookieStore.delete("hrms_superadmin_session");
  return Response.json({ success: true });
}