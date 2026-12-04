import { useState, type FormEvent } from "react";
import { supabase } from "../lib/supabase";
import { Notice } from "../components/ui";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
function frenchError(msg: string): string {
  if (/already registered|already exists/i.test(msg)) return "Un compte existe déjà avec cet email. Connecte-toi.";
  if (/invalid login credentials/i.test(msg)) return "Email ou mot de passe incorrect.";
  if (/email not confirmed/i.test(msg)) return "Confirme ton email avec le lien reçu, puis connecte-toi.";
  if (/rate limit/i.test(msg)) return "Trop de tentatives. Attends une minute et réessaie.";
  if (/fetch|network/i.test(msg)) return "Pas de connexion internet. Vérifie ton réseau et réessaie.";
  return "La connexion a échoué. Vérifie tes informations et réessaie.";
}

export function Auth() {
  const [signup, setSignup] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!EMAIL.test(email)) return setError("Saisis un email valide, par exemple prenom@mail.fr.");
    if (password.length < 8) return setError("Le mot de passe doit faire au moins 8 caractères.");
    setBusy(true); setError(null);
    const { data, error } = signup ? await supabase.auth.signUp({ email, password }) : await supabase.auth.signInWithPassword({ email, password });
    setBusy(false);
    if (error) return setError(frenchError(error.message));
    if (signup && !data.session) setSent(true);
  }

  return (
    <main className="pb-page screen no-nav">
      <div style={{ textAlign: "center", margin: "36px 0 8px" }}>
        <span className="pb-bump lg acc-primary" style={{ margin: "0 auto" }}><svg className="pb-ico lg" viewBox="0 0 24 24"><path d="M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM3 12h18M12 3v18M5.6 5.6c3.4 3.4 3.4 9.4 0 12.8M18.4 5.6c-3.4 3.4-3.4 9.4 0 12.8" /></svg></span>
      </div>
      <h1 className="t" style={{ textAlign: "center", margin: "16px 0 6px" }}>Assistant basket</h1>
      <p className="lead" style={{ textAlign: "center", marginBottom: 24 }}>Leçons, entraînements et stratégie de match pour ton équipe.</p>
      {sent ? <Notice tone="ok">Compte créé. Ouvre le lien envoyé à {email} pour l'activer, puis reviens te connecter.</Notice> : (
        <form className="col" onSubmit={submit} noValidate>
          <div className="field"><label className="lbl" htmlFor="email">Email</label>
            <input id="email" className="input" type="email" autoComplete="email" inputMode="email" spellCheck={false} value={email} onChange={(e) => setEmail(e.target.value)} placeholder="prenom@mail.fr…" /></div>
          <div className="field"><label className="lbl" htmlFor="pwd">Mot de passe</label>
            <input id="pwd" className="input" type="password" autoComplete={signup ? "new-password" : "current-password"} value={password} onChange={(e) => setPassword(e.target.value)} placeholder="8 caractères minimum…" /></div>
          {error ? <Notice tone="error">{error}</Notice> : null}
          <button className="pb-btn primary lg block" type="submit" disabled={busy} style={{ marginTop: 8 }}>{busy ? "Un instant…" : signup ? "Créer mon compte" : "Me connecter"}</button>
          <button type="button" className="link" style={{ justifySelf: "center" }} onClick={() => { setSignup(!signup); setError(null); }}>
            {signup ? "J'ai déjà un compte" : "Créer un compte coach"}
          </button>
        </form>
      )}
    </main>
  );
}
