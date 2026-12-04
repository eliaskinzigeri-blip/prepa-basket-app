import { useEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { BackButton, fmtDate, Notice, RichText, Spinner } from "../components/ui";
import { loadExercises, loadLessons } from "../lib/content";
import { isoDate } from "../lib/planner";
import { useStore } from "../lib/store";
import { supabase } from "../lib/supabase";
import type { MatchInfo } from "../lib/types";

export function MatchList() {
  const { team } = useStore();
  if (!team) return null;
  const today = isoDate(new Date());
  const next = team.matches.filter((m) => m.date >= today && m.score.us == null);
  const past = team.matches.filter((m) => !next.includes(m)).reverse();
  const row = (m: MatchInfo) => (
    <Link key={m.external_id} to={`/match/${m.external_id}`} className="pb-glass list-card">
      <div className="row between"><h4>{m.home ? "vs" : "à"} {m.opponent}</h4>{m.score.us != null ? <span className="tag">{m.score.us} - {m.score.them}</span> : null}</div>
      <p>{fmtDate(m.date)}{m.start_min ? ` · ${Math.floor(m.start_min / 60)}h${String(m.start_min % 60).padStart(2, "0")}` : ""}</p>
    </Link>);
  return (
    <main className="pb-page screen">
      <h1 className="t">Matchs</h1>
      <p className="lead" style={{ margin: "4px 0 0" }}>Choisis un match pour préparer ta stratégie avec l'assistant.</p>
      <div className="lbl section">À venir</div>
      <div className="stack">{next.length ? next.map(row) : <p className="muted-s">Aucun match à venir au calendrier.</p>}</div>
      {past.length ? <><div className="lbl section">Joués</div><div className="stack">{past.slice(0, 8).map(row)}</div></> : null}
    </main>
  );
}

interface Msg { role: "user" | "assistant"; content: string }

export function MatchStrategy() {
  const { id = "" } = useParams();
  const { team, seen, logs } = useStore();
  const match = team?.matches.find((m) => m.external_id === id);
  const [strategy, setStrategy] = useState("");
  const [chat, setChat] = useState<Msg[]>([]);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState<string | null>(null);
  const bottom = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!team) return;
    supabase.from("ab_strategies").select("strategy,chat").eq("team_id", team.id).eq("match_key", id).maybeSingle()
      .then(({ data }) => { if (data) { setStrategy(data.strategy ?? ""); setChat((data.chat as Msg[]) ?? []); } setLoading(false); });
  }, [team, id]);
  useEffect(() => { bottom.current?.scrollIntoView({ block: "end" }); }, [chat, busy]);
  if (!team) return null;

  async function context() {
    const [lessons, exos] = await Promise.all([loadLessons(), loadExercises()]);
    const byEx = new Map(exos.map((e) => [e.id, e]));
    const lastFb = new Map<string, string>();
    for (const l of [...logs].reverse()) lastFb.set(l.exercise_id, l.feedback);
    return {
      team: { name: team!.name, category: team!.category, division: team!.division, level_score: team!.level_score, players: team!.players, objectives: team!.objectives, objectives_note: team!.objectives_note },
      match: match ? { opponent: match.opponent, date: match.date, home: match.home } : { opponent: "adversaire non précisé" },
      lessons: lessons.filter((l) => seen.has(l.id)).map((l) => ({ title: l.title, level: l.level, retenir: l.retenir })),
      exercises: [...lastFb].map(([eid, feedback]) => ({ titre: byEx.get(eid)?.titre ?? eid, difficulte: byEx.get(eid)?.difficulte ?? "?", feedback })),
    };
  }
  async function call(action: "strategy" | "chat", messages: Msg[]) {
    setBusy(true); setErr(null);
    try {
      const { data, error } = await supabase.functions.invoke("ab-coach", { body: { action, context: await context(), strategy, messages } });
      if (error || data?.error) throw new Error(data?.error ?? "Le service de stratégie ne répond pas.");
      const next = action === "chat" ? [...messages, { role: "assistant" as const, content: data.reply }] : messages;
      setStrategy(data.strategy); setChat(next);
      await supabase.from("ab_strategies").upsert({ team_id: team!.id, match_key: id, opponent: match?.opponent ?? null, strategy: data.strategy, chat: next, updated_at: new Date().toISOString() }, { onConflict: "team_id,match_key" });
    } catch (e) { setErr((e as Error).message); }
    setBusy(false);
  }
  const send = () => {
    const t = text.trim(); if (!t || busy) return;
    setText(""); const msgs = [...chat, { role: "user" as const, content: t }]; setChat(msgs); void call("chat", msgs);
  };

  return (
    <main className="pb-page screen" style={{ paddingBottom: 240 }}>
      <div className="hdr"><BackButton to="/match" /></div>
      <h1 className="t" style={{ margin: "8px 0 4px" }}>{match ? `${match.home ? "vs" : "à"} ${match.opponent}` : "Stratégie de match"}</h1>
      {match ? <p className="muted-s" style={{ margin: 0 }}>{fmtDate(match.date)} · {match.competition ?? ""}</p> : null}
      {err ? <div style={{ marginTop: 12 }}><Notice tone="error">{err}</Notice></div> : null}
      {loading ? <Spinner /> : !strategy ? (
        <div className="pb-glass hero acc-primary" style={{ padding: 18, marginTop: 14 }}>
          <p className="body" style={{ margin: "0 0 12px" }}>L'assistant crée une stratégie de base adaptée au niveau de ton équipe, aux {seen.size} leçon(s) vue(s) et à tes retours sur les exercices. Tu l'affines ensuite en lui décrivant l'adversaire.</p>
          <button type="button" className="pb-btn primary lg block" disabled={busy} onClick={() => call("strategy", [])}>{busy ? "Création en cours…" : "Créer la stratégie de base"}</button>
        </div>
      ) : (<>
        <div className="pb-glass" style={{ padding: 16, marginTop: 14 }}><RichText text={strategy} /></div>
        <div className="lbl section">Affiner avec l'assistant</div>
        <div className="chat">{chat.map((m, i) => <div key={i} className={`bubble ${m.role === "user" ? "me" : "ai"}`}>{m.content}</div>)}{busy ? <div className="bubble ai">L'assistant réfléchit…</div> : null}<div ref={bottom} /></div>
        <div className="composer">
          <textarea aria-label="Message" value={text} onChange={(e) => setText(e.target.value)} placeholder="Ex. ils jouent en zone 2-3 et pressent tout terrain…" rows={1} />
          <button type="button" className="pb-btn primary" style={{ height: 48 }} disabled={busy || !text.trim()} onClick={send}>Envoyer</button>
        </div>
      </>)}
    </main>
  );
}
