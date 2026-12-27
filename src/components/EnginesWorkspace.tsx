import { LookForgePanel } from "./engines/LookForgePanel";
import { MindIndexPanel } from "./engines/MindIndexPanel";
import { OrbitRenderPanel } from "./engines/OrbitRenderPanel";
import { RightsGuardPanel } from "./engines/RightsGuardPanel";
import { ShipPackPanel } from "./engines/ShipPackPanel";
import { TypeVaultPanel } from "./engines/TypeVaultPanel";
import { getStrings } from "../lib/i18n";
import { useEvouryStore, type EngineId } from "../store/useEvouryStore";

const MOBILE_TABS: { id: EngineId; label: string }[] = [
  { id: "lookforge", label: "LookForge" },
  { id: "typevault", label: "TypeVault" },
  { id: "orbitrender", label: "OrbitRender" },
  { id: "rightsguard", label: "RightsGuard" },
  { id: "shippack", label: "ShipPack" },
  { id: "mindindex", label: "MindIndex" },
];

export function EnginesWorkspace() {
  const { activeEngine, setActiveEngine, language } = useEvouryStore();
  const s = getStrings(language);

  return (
    <div className="flex flex-col h-full min-h-0 overflow-hidden">
      {/* Compact switcher shown only below md where top-bar segmented control hides */}
      <div
        className="md:hidden px-4 py-2 overflow-x-auto shrink-0"
        style={{ borderBottom: "0.5px solid var(--mac-hairline)" }}
      >
        <div className="mac-segmented" role="tablist" aria-label={s.enginesAriaLabel}>
          {MOBILE_TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={activeEngine === t.id}
              data-active={activeEngine === t.id}
              onClick={() => setActiveEngine(t.id)}
              className="mac-segmented-item"
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      <div className="flex-1 min-h-0 overflow-hidden">
        {activeEngine === "lookforge" && <LookForgePanel />}
        {activeEngine === "typevault" && <TypeVaultPanel />}
        {activeEngine === "orbitrender" && <OrbitRenderPanel />}
        {activeEngine === "rightsguard" && <RightsGuardPanel />}
        {activeEngine === "shippack" && <ShipPackPanel />}
        {activeEngine === "mindindex" && <MindIndexPanel />}
      </div>
    </div>
  );
}
