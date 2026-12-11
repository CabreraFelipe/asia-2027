import type { RouteObject } from "react-router";
import { Card } from "../../ui";

function Placeholder() {
  return (
    <Card title="Salud">
      <p className="text-soft">En construcción.</p>
    </Card>
  );
}

// Owned by the salud module. Paths are relative to "/salud".
export const routes: RouteObject[] = [{ index: true, element: <Placeholder /> }];
