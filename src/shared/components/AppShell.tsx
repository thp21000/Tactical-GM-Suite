import type { ReactNode } from "react";
import type { AppRoute } from "../../core/types/coreTypes";
import { Sidebar } from "./Sidebar";
import {RememberedScrollArea} from "./RememberedScrollArea";

type AppShellProps = {
  route: AppRoute;
  onRouteChange: (route: AppRoute) => void;
  children: ReactNode;
};

export function AppShell({ route, onRouteChange, children }: AppShellProps) {
  return (
    <div className="app-shell">
      <div className="app-body">
        <Sidebar route={route} onRouteChange={onRouteChange} />
        <RememberedScrollArea key={route} route={route}>{children}</RememberedScrollArea>
      </div>
    </div>
  );
}
