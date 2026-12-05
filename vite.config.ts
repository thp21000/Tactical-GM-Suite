import { defineConfig } from "vite";
import { execFileSync } from "node:child_process";
import react from "@vitejs/plugin-react";

function getBuildCommit(): string {
  // Read the checked-out revision, not the current remote branch or a manually
  // maintained string. GitHub Actions checks out the revision being built.
  try {
    const sha = execFileSync("git", ["rev-parse", "HEAD"], { encoding: "utf8" }).trim();
    if (/^[0-9a-f]{40}$/i.test(sha)) return sha;
  } catch {
    // Source archives may not contain .git.
  }
  const sha = process.env.GITHUB_SHA ?? "";
  return /^[0-9a-f]{40}$/i.test(sha) ? sha : "";
}

export default defineConfig({
  define: {
    "import.meta.env.VITE_APP_COMMIT": JSON.stringify(getBuildCommit()),
  },
  base: "/Tactical-GM-Suite/",
  plugins: [react()],
  build: {
    rollupOptions: {
      input: {
        main: "index.html",
        background: "background.html",
      },
    },
  },
});
