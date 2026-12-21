import { useEffect, useRef, useState, type FocusEvent } from "react";
import { Activity, ListOrdered, LayoutDashboard, Ruler, Settings, CalendarDays, Package, Crown, Beer, CloudSun, Eye } from "lucide-react";
import clsx from "clsx";
import { useAppPreferences } from "../../core/preferences/AppPreferencesProvider";
import { canOpenAppRoute } from "../../core/modules/moduleState";
import { useI18n } from "../../i18n";
import type { AppRoute } from "../../core/types/coreTypes";

const items = [
  { id: "dashboard", Icon: LayoutDashboard },
  { id: "initiative", Icon: ListOrdered },
  { id: "range", Icon: Ruler },
  { id: "stats", Icon: Activity },
  { id: "calendar", Icon: CalendarDays },
  { id: "loot", Icon: Package },
  { id: "boss", Icon: Crown },
  { id: "tavern", Icon: Beer },
  { id: "environment", Icon: CloudSun },
  { id: "vision", Icon: Eye },
  { id: "settings", Icon: Settings },
] as const;

type SidebarProps = {
  route: AppRoute;
  onRouteChange: (route: AppRoute) => void;
};

export function Sidebar({ route, onRouteChange }: SidebarProps) {
  const [isOpen, setIsOpen] = useState(false);
  const {moduleStates}=useAppPreferences();
  const {t}=useI18n();
  const sidebarRef = useRef<HTMLElement>(null);

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setIsOpen(false);
      }
    }

    document.addEventListener("keydown", handleKeyDown);

    return () => {
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  function handleBlur(event: FocusEvent<HTMLElement>) {
    if (!sidebarRef.current?.contains(event.relatedTarget as Node | null)) {
      setIsOpen(false);
    }
  }

  return (
    <nav
      ref={sidebarRef}
      className={clsx("sidebar", isOpen && "sidebar--open")}
      aria-label={t("dashboard.navigation")}
      onMouseEnter={() => setIsOpen(true)}
      onMouseLeave={() => setIsOpen(false)}
      onFocus={() => setIsOpen(true)}
      onBlur={handleBlur}
    >
      <div className="sidebar__items">
        {items.filter(({id})=>canOpenAppRoute(id,moduleStates)).map(({ id, Icon }) => {const label=t('dashboard.nav.'+id);return (
          <button
            key={id}
            className={clsx("nav-item", route === id && "nav-item--active")}
            onClick={() => {
              onRouteChange(id);
              setIsOpen(false);
            }}
            type="button"
            title={label}
            aria-label={label}
            aria-current={route===id?'page':undefined}
          >
            <span className="nav-item__icon">
              <Icon size={18} aria-hidden="true" />
            </span>
            <span className="nav-item__label">{label}</span>
          </button>
        );})}
      </div>
    </nav>
  );
}
