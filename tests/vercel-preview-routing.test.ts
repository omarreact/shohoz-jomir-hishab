import { readFileSync } from "node:fs";
import { join } from "node:path";

type Config = {
  git?: {
    deploymentEnabled?: boolean | Record<string, boolean>;
  };
};

describe("Vercel deployment safety gate for LandBD", () => {
  const config = JSON.parse(readFileSync(join(process.cwd(), "vercel.json"), "utf8")) as Config;
  const rules = config.git?.deploymentEnabled;

  test("production branch is disabled after owner-approved Cloudflare cutover", () => {
    expect(typeof rules).toBe("object");
    expect((rules as Record<string, boolean>).main).toBe(false);
    expect((rules as Record<string, boolean>)["*"]).toBe(false);
  });

  test("all Vercel Git deployments remain disabled", () => {
    expect(rules).toEqual({
      "*": false,
      main: false,
    });
  });
});
