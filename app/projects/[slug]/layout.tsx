import type { ReactNode } from "react";

/** Every page checks its own access and draws its own loading state, so nothing here waits.
 * The attribute keeps the side rail's place in globals.css until the rail arrives. */
export default function ProjectLayout({ children }: { children:ReactNode }) {
  return <div data-dx-project-page className="flex w-full min-w-0 flex-1 flex-col">{children}</div>;
}
