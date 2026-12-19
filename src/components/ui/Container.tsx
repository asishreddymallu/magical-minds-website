import type { ComponentPropsWithoutRef } from "react";
import { cx } from "@/lib/cx";

type ContainerElement = "div" | "section" | "header" | "footer" | "nav" | "main";

interface ContainerProps extends ComponentPropsWithoutRef<"div"> {
  /** The element to render; `div` by default. */
  as?: ContainerElement;
}

/** The page width from DESIGN.md §4: max-w-7xl with fluid side padding. */
export function Container({ as: Tag = "div", className, ...rest }: ContainerProps) {
  return <Tag className={cx("page-container", className)} {...rest} />;
}
