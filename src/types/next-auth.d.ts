import "next-auth";

declare module "next-auth" {
  interface Session {
    user: {
      id: string;
      name?: string | null;
      email?: string | null;
      image?: string | null;
    };
    /** Epoch ms of the sign-in; absent on logins from before it was recorded. */
    signedInAt?: number;
  }
}
