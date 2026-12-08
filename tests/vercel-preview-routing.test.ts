import { readFileSync } from "node:fs";
import { join } from "node:path";

type Config = {
  git?: {
    deploymentEnabled?: boolean | Record<string, boolean>;
  };
};

// Cloudflare Workers (landbd-app) is the production host. Vercel Git
// deployments are switched off for every branch, including main.
describe("Vercel deployment safety gate for LandBD", () => {
  const config = JSON.parse(readFileSync(join(process.cwd(), "vercel.json"), "utf8")) as Config;
  const rules = config.git?.deploymentEnabled;

  test("Vercel Git deployments are disabled for every branch (Cloudflare is primary)", () => {
    expect(rules).toEqual({
      "*": false,
      main: false,
    });
  });
});
