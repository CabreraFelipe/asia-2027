import type { RouteObject } from "react-router";
import { Card } from "../../ui";

function Placeholder() {
  return (
    <Card title="Dieta">
      <p className="text-soft">En construcción.</p>
    </Card>
  );
}

// Owned by the dieta module. Paths are relative to "/dieta".
export const routes: RouteObject[] = [{ index: true, element: <Placeholder /> }];
