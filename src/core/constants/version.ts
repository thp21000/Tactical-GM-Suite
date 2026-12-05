import manifest from "../../../public/manifest.json";

export const APP_VERSION = manifest.version;
export const APP_COMMIT: string = import.meta.env.VITE_APP_COMMIT ?? "";
export const APP_COMMIT_SHORT = APP_COMMIT ? APP_COMMIT.slice(0, 7) : "";
