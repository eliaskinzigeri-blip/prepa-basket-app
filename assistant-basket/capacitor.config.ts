// APK Android « Assistant basket » : l'app web compilée (dist) dans une coquille Capacitor.
import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "fr.assistantbasket.app",
  appName: "Assistant basket",
  webDir: "dist",
  backgroundColor: "#050a1f",
};

export default config;
