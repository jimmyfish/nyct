import "./FolderRow.css";
import type { CSSProperties, MouseEvent, ReactNode } from "react";
import type { MenuItem } from "../store";
import { ctxAt, ctxBelow } from "../lib/ctx";
import { Icon, type IconName } from "./Icon";

/** A folder's row in a sidebar tree (ypacapy's FolderRow): an optional checkbox before it, then the caret, an icon, its
 *  name and how many it holds. The caret is one right-pointing chevron, turned down by CSS while the folder is open. A
 *  click on the row opens or closes it; a menu, when given, shows on right-click and on its "…" button. `glide` is the
 *  row's stable key for the tree's open/close motion (data-glide). */
export function FolderRow({
  name,
  count,
  open,
  onToggle,
  indent,
  icon = "folder",
  check,
  menu,
  glide,
}: {
  name: string;
  count: number;
  open: boolean;
  onToggle: () => void;
  indent: number;
  icon?: IconName;
  check?: ReactNode;
  menu?: () => MenuItem[];
  glide?: string;
}) {
  return (
    // biome-ignore lint/a11y/noNoninteractiveElementInteractions: the row is a listitem; its button child carries focus and keys, the context menu is a mouse shortcut
    // biome-ignore lint/a11y/useSemanticElements: rows are styled divs (.row, glide); an li would bring list defaults the CSS does not reset
    <div
      className="row row-folder"
      role="listitem"
      data-glide={glide}
      style={indent ? ({ "--indent": `${indent}px` } as CSSProperties) : undefined}
      onContextMenu={menu ? (e) => ctxAt(e, menu()) : undefined}
    >
      {check}
      <button type="button" className="row-main" aria-expanded={open} onClick={onToggle}>
        <Icon name="chevron-right" className="caret" />
        <Icon name={icon} className="folder" />
        <span className="name">{name}</span>
        <span className="count" title={`${count} inside`}>
          ({count})
        </span>
      </button>
      {menu && (
        <button
          type="button"
          className="icon-btn row-more"
          aria-label={`More for ${name}`}
          aria-haspopup="menu"
          title="More, or right-click the row"
          onClick={(e: MouseEvent<HTMLButtonElement>) => ctxBelow(e.currentTarget, menu())}
        >
          <Icon name="ellipsis" />
        </button>
      )}
    </div>
  );
}
