import "./SchemePicker.css";
import type { CSSProperties } from "react";
import { useStore } from "../store";
import { applyLook, osDark } from "../lib/look";
import { SCHEME_OPTS, schemeInk, schemeOpt, schemeSwatch } from "../lib/themes";
import { SetPicker, type PickItem } from "./SetPicker";

/** A scheme's chip: three lines of code in its own colours on its own background, as the diff would colour them */
export function SchemeChip({ id }: { id: string }) {
  const [bg, green, yellow, blue, red] = schemeSwatch(id);
  const style = { "--sw-bg": bg, "--sw-fg": schemeInk(id), "--sw-1": green, "--sw-2": yellow, "--sw-3": blue, "--sw-4": red } as CSSProperties;
  return (
    <span className="scheme-chip" aria-hidden="true" style={style}>
      <span>
        <b className="k" />
        <b className="t" />
      </span>
      <span>
        <b className="t2" />
        <b className="s" />
      </span>
      <span>
        <b className="n" />
        <b className="e" />
      </span>
    </span>
  );
}

/**
 * One colour scheme slot: the chip, a trigger and a searchable menu (ypacapy's scheme picker). The light slot lists light
 * schemes, the dark slot dark ones (a saved pick of the other tone stays listed). Type to filter by name or family,
 * arrows move, Enter or a click picks, Esc puts the saved one back. The highlighted scheme shows on the whole app until
 * then (applyLook's peek); opening puts the highlight on the saved scheme and nothing previews until it moves.
 */
export function SchemePicker(p: { id: string; slot: "light" | "dark"; label: string; value: string; onChange: (id: string) => void }) {
  const tone = p.slot;
  const pool = SCHEME_OPTS.filter((x) => x.dark === (tone === "dark") || x.id === p.value);
  const items = (q: string): PickItem[] => {
    // every word must hit the name or the family: "mono", "gruv", "pro spec"
    const words = q.trim().toLowerCase().split(/\s+/).filter(Boolean);
    return pool
      .filter((x) => words.every((w) => `${x.name} ${x.family}`.toLowerCase().includes(w)))
      .map((x) => ({ value: x.id, label: x.name, group: x.family, lead: <SchemeChip id={x.id} /> }));
  };
  // the saved look comes back on null; read at the time, so a pick made a moment ago is the one put back
  const peek = (id: string | null) => applyLook(useStore.getState().settings, osDark(), id ? { scheme: id } : undefined);
  return (
    <>
      <SchemeChip id={p.value} />
      <SetPicker
        id={p.id}
        label={p.label}
        face={<span className="name">{schemeOpt(p.value).name}</span>}
        value={p.value}
        items={items}
        search="Search themes"
        empty="No scheme matches"
        menuLabel={`Pick a ${tone} scheme`}
        listLabel={`${tone === "dark" ? "Dark" : "Light"} schemes`}
        onPick={p.onChange}
        onPeek={peek}
      />
    </>
  );
}
