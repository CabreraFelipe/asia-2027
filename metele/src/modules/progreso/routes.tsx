import type { RouteObject } from "react-router";
import { Card } from "../../ui";

function Placeholder() {
  return (
    <Card title="Progreso">
      <p className="text-soft">En construcción.</p>
    </Card>
  );
}

// Owned by the progreso module. Paths are relative to "/progreso".
export const routes: RouteObject[] = [{ index: true, element: <Placeholder /> }];
