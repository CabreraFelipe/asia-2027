import type { RouteObject } from "react-router";
import { Card } from "../../ui";

function Placeholder() {
  return (
    <Card title="Inicio">
      <p className="text-soft">En construcción.</p>
    </Card>
  );
}

// Owned by the inicio module. Paths are relative to "/".
export const routes: RouteObject[] = [{ index: true, element: <Placeholder /> }];
