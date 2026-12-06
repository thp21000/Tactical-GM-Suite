import type { ReactNode, CSSProperties } from "react";
import type { AppRoute } from "../../core/types/coreTypes";
import {getActionPopoverSize} from "../../core/obr/popoverSize";
import { Sidebar } from "./Sidebar";
import {RememberedScrollArea} from "./RememberedScrollArea";

type AppShellProps = {
  route: AppRoute;
  onRouteChange: (route: AppRoute) => void;
  children: ReactNode;
};

export function AppShell({ route, onRouteChange, children }: AppShellProps) {
  const size=getActionPopoverSize(route);
  return (
    <div className={`app-shell${route==="loot"?" app-shell--loot":""}`} style={{"--tgm-shell-width":`${size.width}px`,"--tgm-shell-height":`${size.height}px`} as CSSProperties}>
      <div className="app-body">
        <Sidebar route={route} onRouteChange={onRouteChange} />
        <RememberedScrollArea key={route} route={route}>{children}</RememberedScrollArea>
      </div>
    </div>
  );
}
