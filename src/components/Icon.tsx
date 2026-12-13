import "./Icon.css";
import { PH, type PhName } from "./phosphor";

/** Icons: Phosphor, duotone weight (MIT, the notice is in phosphor.ts), on its 256 grid, as ypacapy draws them; ×, +
 *  and ✓ are ypacapy's own in its style. The names are the preview's sprite ids (kit.mjs ICONS). */
export type IconName = PhName;

export const isIconName = (n: string): n is IconName => n in PH;

/** One component draws every icon. The <g> stops .ico's stroke (a line icon's default) from reaching Phosphor's
 *  filled shapes. The drawings are fixed strings from phosphor.ts, never user input. */
export function Icon({ name, className }: { name: IconName; className?: string }) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256" aria-hidden="true" className={className ? `ico ${className}` : "ico"}>
      <g fill="none" stroke="none" dangerouslySetInnerHTML={{ __html: PH[name] }} />
    </svg>
  );
}
