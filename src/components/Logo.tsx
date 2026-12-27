import { LOGO_MARK } from "../data/logo-paths";

export function EvouryLogo({ size = 24 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 1200 1200"
      fill="none"
      aria-hidden="true"
      className="shrink-0"
    >
      {LOGO_MARK.map((p, idx) => (
        <path
          key={idx}
          d={p.d}
          fillRule={p.fillRule}
          fill="var(--evoury-logo)"
        />
      ))}
    </svg>
  );
}
