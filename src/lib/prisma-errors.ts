import { Prisma } from "@prisma/client";

/** A write hit a unique constraint (Prisma P2002). */
export function isUniqueViolation(error: unknown): boolean {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002";
}

/**
 * Run `write` again when it loses a race on a unique constraint. For writes that
 * read the next free number (an order, a set number) and then insert it: the
 * retry reads again and gets the number the other request didn't take.
 */
export async function retryOnUniqueViolation<T>(write: () => Promise<T>, attempts = 3): Promise<T> {
  for (let attempt = 1; ; attempt++) {
    try {
      return await write();
    } catch (error) {
      if (attempt >= attempts || !isUniqueViolation(error)) throw error;
    }
  }
}
