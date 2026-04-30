import { cookies } from "next/headers";
import { NextRequest, NextResponse } from "next/server";
import { ROUTES } from "@/constants";

export async function GET(request: NextRequest) {
  const jar = await cookies();
  const toDelete = jar
    .getAll()
    .filter(
      (c) =>
        c.name.startsWith("authjs.") ||
        c.name.startsWith("__Secure-authjs.") ||
        c.name.startsWith("next-auth.")
    )
    .map((c) => c.name);

  const response = NextResponse.redirect(new URL(ROUTES.SIGN_IN, request.url));
  for (const name of toDelete) {
    response.cookies.delete(name);
  }
  return response;
}
