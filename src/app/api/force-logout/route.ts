import { cookies } from "next/headers";
import { redirect } from "next/navigation";

export async function GET() {
  const jar = await cookies();

  for (const cookie of jar.getAll()) {
    if (
      cookie.name.startsWith("authjs.") ||
      cookie.name.startsWith("__Secure-authjs.") ||
      cookie.name.startsWith("next-auth.")
    ) {
      jar.delete(cookie.name);
    }
  }

  redirect("/sign-in");
}
