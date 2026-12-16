import { useEffect, useState } from "react";
import { Link } from "react-router";
import { useAccountApi } from "../account";
import { Card, Status } from "../ui";

type History = {
  bodies: { date: string; weight: number }[];
  workouts: { id: string; date: string; name: string | null; source: "classic" | "pro" | "app"; sets: { exerciseName: string; kg: number | null; reps: number | null; kind: string }[] }[];
};

const fmtDay = (d: string) => new Date(`${d}T12:00:00`).toLocaleDateString("es-UY", { weekday: "short", day: "numeric", month: "short", year: "numeric" });
const kg = (n: number) => n.toLocaleString("es-UY", { maximumFractionDigits: 1 });

export function History() {
  const api = useAccountApi();
  const [data, setData] = useState<History | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => { api<History>("/history").then(setData, (e) => setError(e.message)); }, [api]);

  if (error) return <Status tone="error">{error}</Status>;
  if (!data) return <Status>Cargando tu historial…</Status>;
  if (!data.bodies.length && !data.workouts.length)
    return (
      <Card title="Todavía no hay registros">
        <p className="text-soft">
          Si tenés una copia de seguridad, <Link className="font-bold text-accent underline" to="/importar">recuperá tus datos</Link> y vas a ver tus registros acá.
        </p>
      </Card>
    );

  return (
    <>
      <h1 className="text-3xl font-extrabold">Historial</h1>
      <Card title={`Pesajes · ${data.bodies.length}`}>
        <ul data-testid="weights" className="divide-y divide-line">
          {data.bodies.map((b) => (
            <li key={b.date} className="flex justify-between py-2">
              <span className="text-soft">{fmtDay(b.date)}</span>
              <span className="font-bold tabular-nums">{kg(b.weight)} kg</span>
            </li>
          ))}
        </ul>
      </Card>
      <Card title={`Entrenamientos · ${data.workouts.length}`}>
        <ul data-testid="workouts" className="divide-y divide-line">
          {data.workouts.map((w) => {
            const effective = w.sets.filter((s) => s.kind === "effective");
            const exercises = new Set(w.sets.map((s) => s.exerciseName)).size;
            return (
              <li key={w.id} className="flex justify-between gap-3 py-2">
                <span>
                  <span className="block font-bold">{w.name ?? (w.source === "pro" ? "Sesión PRO" : "Rutina")}</span>
                  <span className="text-sm text-soft">{fmtDay(w.date)}</span>
                </span>
                <span className="text-right text-sm text-soft tabular-nums">
                  {exercises} ejercicios<br />{effective.length} series
                </span>
              </li>
            );
          })}
        </ul>
      </Card>
    </>
  );
}
