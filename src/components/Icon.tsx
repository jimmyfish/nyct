import "./Icon.css";
import { LOGOS } from "./logos";
import { PH } from "./phosphor";

/** Icons: Phosphor, duotone weight (MIT, the notice is in phosphor.ts), on its 256 grid, as ypacapy draws them; ×, +
 *  and ✓ are ypacapy's own in its style. The hosts and tools (logo-github and the rest) are nyct's own drawings in the
 *  same manner, in logos.ts. The names are the preview's sprite ids (kit.mjs ICONS). */
const ICONS = { ...PH, ...LOGOS };
export type IconName = keyof typeof ICONS;

export const isIconName = (n: string): n is IconName => n in ICONS;

/** One component draws every icon. The <g> stops .ico's stroke (a line icon's default) from reaching Phosphor's
 *  filled shapes. The drawings are fixed strings from phosphor.ts and logos.ts, never user input. */
export function Icon({ name, className }: { name: IconName; className?: string }) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256" aria-hidden="true" className={className ? `ico ${className}` : "ico"}>
      {/* biome-ignore lint/security/noDangerouslySetInnerHtml: ICONS holds fixed SVG markup from phosphor.ts and logos.ts, never user input */}
      <g fill="none" stroke="none" dangerouslySetInnerHTML={{ __html: ICONS[name] }} />
    </svg>
  );
}
