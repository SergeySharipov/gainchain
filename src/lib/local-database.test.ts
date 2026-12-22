import { describe, expect, it } from "vitest";
import { isLocalDatabase } from "./local-database";

describe("isLocalDatabase", () => {
  it.each([
    "postgresql://user:pw@localhost:5432/app",
    "postgresql://user:pw@127.0.0.1/app",
    "postgresql://user:pw@[::1]:5432/app",
  ])("accepts %s", (url) => expect(isLocalDatabase(url)).toBe(true));

  it.each([
    undefined,
    "",
    "not a url",
    "postgresql://user:pw@ep-x.us-east-1.aws.neon.tech/app",
    "postgresql://user:pw@localhost.example.com/app",
    "postgresql://localhost:pw@db.example.com/app",
    "postgresql://user:pw@localhost/app?host=db.example.com",
  ])("refuses %s", (url) => expect(isLocalDatabase(url)).toBe(false));
});
