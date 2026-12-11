import type { RouteObject } from "react-router";
import { Card } from "../../ui";

function Placeholder() {
  return (
    <Card title="Gym">
      <p className="text-soft">En construcción.</p>
    </Card>
  );
}

// Owned by the gym module. Paths are relative to "/gym".
export const routes: RouteObject[] = [{ index: true, element: <Placeholder /> }];
