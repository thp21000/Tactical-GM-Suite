import { defineConfig, type Plugin } from "vite";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { packLocales } from "./src/i18n/localePack";
import { bundleAttribution } from "./scripts/bundle-attribution.mjs";
import { execFileSync } from "node:child_process";
import react from "@vitejs/plugin-react";
import soundCatalog from "./src/features/stats/services/statTrackerSoundCatalog.json";
import {trackerSoundRevisions} from "./scripts/stat-sound-revisions.mjs";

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

// Pack the bilingual catalogue at build time instead of evaluating two large
// objects and merging them separately in every Owlbear iframe.
function packedLocales(): Plugin {
  const source = fileURLToPath(new URL("./src/i18n/localeData.ts", import.meta.url)).replaceAll("\\", "/");
  const fr = fileURLToPath(new URL("./src/i18n/locales/fr.json", import.meta.url));
  const en = fileURLToPath(new URL("./src/i18n/locales/en.json", import.meta.url));
  return {
    name: "tgm-packed-locales",
    apply: "build",
    enforce: "pre",
    load(id) {
      if (id.replaceAll("\\", "/") !== source) return;
      this.addWatchFile(fr);
      this.addWatchFile(en);
      const packed = packLocales(JSON.parse(readFileSync(fr, "utf8")), JSON.parse(readFileSync(en, "utf8")));
      // JSON.parse preserves literal keys and avoids constructing two dictionaries.
      return "export default JSON.parse(" + JSON.stringify(JSON.stringify(packed)) + ");";
    },
  };
}

export default defineConfig({
  define: {
    __TGM_SOUND_REVISIONS__: JSON.stringify(trackerSoundRevisions(soundCatalog)),
    "import.meta.env.VITE_APP_COMMIT": JSON.stringify(getBuildCommit()),
  },
  base: "/Tactical-GM-Suite/",
  plugins: [packedLocales(), react(), bundleAttribution()],
  build: {
    manifest: true,
    rollupOptions: {
      input: {
        main: "index.html",
        background: "background.html",
      },
    },
  },
});
