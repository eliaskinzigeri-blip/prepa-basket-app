// Édition de l'app, fixée à la compilation (VITE_EDITION).
// "standard" = site + IPA (comportement d'origine). "ami" = APK Android pour un ailier fort,
// sans rameur, balance connectée, ceinture cardio, sommeil ni NoteFlow.
export const EDITION: string = (import.meta.env.VITE_EDITION as string | undefined) ?? "standard";
export const IS_AMI = EDITION === "ami";
export const FEATURES = {
  rower: !IS_AMI,
  scale: !IS_AMI,
  heartBelt: !IS_AMI,
  sleep: !IS_AMI,
  noteflow: !IS_AMI,
};
