import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "./supabase";
import { levelFromCompetition } from "./level";
import type { ExerciseLog, Feedback, MatchInfo, Plan, Team } from "./types";

interface Store {
  session: Session | null; ready: boolean; team: Team | null;
  seen: Set<string>; logs: ExerciseLog[]; plans: Plan[];
  saveTeam: (t: Partial<Team>) => Promise<string | null>;
  markSeen: (lessonId: string) => Promise<void>;
  logExercise: (exerciseId: string, lessonId: string, feedback: Feedback, note?: string) => Promise<void>;
  savePlan: (p: Plan) => Promise<void>;
  togglePlanDone: (p: Plan) => Promise<void>;
  refreshMatches: (force?: boolean) => Promise<void>;
  syncing: boolean;
}
const Ctx = createContext<Store | null>(null);
export const useStore = () => { const s = useContext(Ctx); if (!s) throw new Error("Store absent"); return s; };

const TEAM_COLS = "id,name,category,division,level_score,club,ffbb_team,matches,players,objectives,objectives_note,trainings,ffbb_synced_at";

export async function ffbb<T = any>(body: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.functions.invoke("ab-ffbb", { body });
  if (error || data?.error) throw new Error(data?.error ?? "Le service FFBB ne répond pas. Réessaie plus tard.");
  return data as T;
}

export function StoreProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [ready, setReady] = useState(false);
  const [team, setTeam] = useState<Team | null>(null);
  const [seen, setSeen] = useState<Set<string>>(new Set());
  const [logs, setLogs] = useState<ExerciseLog[]>([]);
  const [plans, setPlans] = useState<Plan[]>([]);
  const [syncing, setSyncing] = useState(false);
  const synced = useRef(false);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => { setSession(data.session); if (!data.session) setReady(true); });
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => { setSession(s); if (!s) { setTeam(null); setReady(true); synced.current = false; } });
    return () => sub.subscription.unsubscribe();
  }, []);

  const uid = session?.user.id;
  useEffect(() => {
    if (!uid) return;
    let off = false;
    (async () => {
      const { data: t } = await supabase.from("ab_teams").select(TEAM_COLS).order("created_at").limit(1).maybeSingle();
      if (off) return;
      setTeam((t as Team | null) ?? null);
      if (t) {
        const [p, l, pl] = await Promise.all([
          supabase.from("ab_lesson_progress").select("lesson_id").eq("team_id", t.id),
          supabase.from("ab_exercise_log").select("id,exercise_id,lesson_id,feedback,note,done_at").eq("team_id", t.id).order("done_at", { ascending: false }).limit(300),
          supabase.from("ab_plans").select("id,plan_date,duration_min,title,focus_lesson_ids,blocks,done").eq("team_id", t.id).order("plan_date"),
        ]);
        if (off) return;
        setSeen(new Set((p.data ?? []).map((r) => r.lesson_id as string)));
        setLogs((l.data ?? []) as ExerciseLog[]);
        setPlans((pl.data ?? []) as Plan[]);
      }
      setReady(true);
    })();
    return () => { off = true; };
  }, [uid]);

  const saveTeam = useCallback(async (patch: Partial<Team>) => {
    const body = { ...patch, updated_at: new Date().toISOString() };
    if (team) {
      const { data, error } = await supabase.from("ab_teams").update(body).eq("id", team.id).select(TEAM_COLS).single();
      if (error) return error.message;
      setTeam(data as Team);
    } else {
      const { data, error } = await supabase.from("ab_teams").insert(body).select(TEAM_COLS).single();
      if (error) return error.message;
      setTeam(data as Team);
    }
    return null;
  }, [team]);

  const markSeen = useCallback(async (lessonId: string) => {
    if (!team || seen.has(lessonId)) return;
    setSeen((s) => new Set(s).add(lessonId));
    await supabase.from("ab_lesson_progress").upsert({ team_id: team.id, lesson_id: lessonId }, { onConflict: "team_id,lesson_id" });
  }, [team, seen]);

  const logExercise = useCallback(async (exerciseId: string, lessonId: string, feedback: Feedback, note?: string) => {
    if (!team) return;
    const { data } = await supabase.from("ab_exercise_log").insert({ team_id: team.id, exercise_id: exerciseId, lesson_id: lessonId, feedback, note: note || null })
      .select("id,exercise_id,lesson_id,feedback,note,done_at").single();
    if (data) setLogs((l) => [data as ExerciseLog, ...l]);
    if (!seen.has(lessonId)) await markSeen(lessonId);
  }, [team, seen, markSeen]);

  const savePlan = useCallback(async (p: Plan) => {
    if (!team) return;
    const { data } = await supabase.from("ab_plans").upsert({ team_id: team.id, plan_date: p.plan_date, duration_min: p.duration_min, title: p.title, focus_lesson_ids: p.focus_lesson_ids, blocks: p.blocks, done: false }, { onConflict: "team_id,plan_date" })
      .select("id,plan_date,duration_min,title,focus_lesson_ids,blocks,done").single();
    if (data) setPlans((all) => [...all.filter((x) => x.plan_date !== p.plan_date), data as Plan].sort((a, b) => a.plan_date.localeCompare(b.plan_date)));
  }, [team]);

  const togglePlanDone = useCallback(async (p: Plan) => {
    if (!p.id) return;
    await supabase.from("ab_plans").update({ done: !p.done }).eq("id", p.id);
    setPlans((all) => all.map((x) => (x.id === p.id ? { ...x, done: !p.done } : x)));
  }, []);

  const refreshMatches = useCallback(async (force = false) => {
    if (!team?.club || !team.ffbb_team) return;
    const last = team.ffbb_synced_at ? Date.parse(team.ffbb_synced_at) : 0;
    const oldId = !team.ffbb_team.id.includes("|"); // équipe enregistrée avec l'ancien connecteur : on la corrige tout de suite
    if (!force && !oldId && Date.now() - last < 12 * 3600_000) return;
    setSyncing(true);
    try {
      const r = await ffbb<{ matches: MatchInfo[]; competition: string | null; teamId: string | null }>({ action: "preview", clubId: team.club.id, teamId: team.ffbb_team.id, teamLabel: team.ffbb_team.label });
      if (!r.teamId) return; // équipe introuvable : on garde ce qui est enregistré
      // Phase la plus récente : le niveau suit la compétition actuelle
      const patch: Partial<Team> = { matches: r.matches, ffbb_synced_at: new Date().toISOString(), ffbb_team: { id: r.teamId, label: `${team.ffbb_team.label.split(" · ")[0]} · ${r.competition ?? team.division ?? ""}` } };
      if (r.competition) { patch.division = r.competition; patch.level_score = levelFromCompetition(r.competition).score; }
      await saveTeam(patch);
    } catch { /* hors ligne ou service FFBB lent : on garde les matchs déjà enregistrés */ }
    setSyncing(false);
  }, [team, saveTeam]);

  useEffect(() => {
    if (team && !synced.current && navigator.onLine) { synced.current = true; void refreshMatches(); }
  }, [team, refreshMatches]);

  const value = useMemo(() => ({ session, ready, team, seen, logs, plans, saveTeam, markSeen, logExercise, savePlan, togglePlanDone, refreshMatches, syncing }),
    [session, ready, team, seen, logs, plans, saveTeam, markSeen, logExercise, savePlan, togglePlanDone, refreshMatches, syncing]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
