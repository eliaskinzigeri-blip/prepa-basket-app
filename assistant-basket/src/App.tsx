import { Navigate, Route, Routes, useLocation } from "react-router-dom";
import { BottomNav, Spinner } from "./components/ui";
import { useStore } from "./lib/store";
import { Auth } from "./screens/Auth";
import { ExercisePlayer } from "./screens/ExercisePlayer";
import { ExerciseDetail } from "./screens/ExerciseDetail";
import { Dessin } from "./screens/Dessin";
import { Home } from "./screens/Home";
import { LessonDetail, LessonInteractive, Lessons } from "./screens/Lessons";
import { MatchList, MatchStrategy } from "./screens/Match";
import { Onboarding } from "./screens/Onboarding";
import { TeamScreen } from "./screens/TeamScreen";
import { Trainings } from "./screens/Trainings";

export function App() {
  const { session, ready, team } = useStore();
  const { pathname } = useLocation();
  if (!ready) return <main className="pb-page screen no-nav"><Spinner /></main>;
  if (!session) return <Auth />;
  if (!team) return <Onboarding />;
  return (
    <div className="app">
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/lecons" element={<Lessons />} />
        <Route path="/lecons/:id" element={<LessonDetail />} />
        <Route path="/lecons/:id/interactif" element={<LessonInteractive />} />
        <Route path="/exercice/:id" element={<ExerciseDetail />} />
        <Route path="/exercice/:id/jouer" element={<ExercisePlayer />} />
        <Route path="/entrainements" element={<Trainings />} />
        <Route path="/dessin" element={<Dessin />} />
        <Route path="/match" element={<MatchList />} />
        <Route path="/match/:id" element={<MatchStrategy />} />
        <Route path="/equipe" element={<TeamScreen />} />
        <Route path="/equipe/modifier" element={<Onboarding edit />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      {pathname.endsWith("/interactif") || pathname.endsWith("/jouer") ? null : <BottomNav />}
    </div>
  );
}
