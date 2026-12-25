"use client";

import { useState } from "react";
import { IconAction } from "./icon-action";
import { FormSelectMenu } from "./select-menu";

/** One setting: a list and a round check beside it, inside a form whose action saves it (#616). The check waits
 * until the choice differs from the saved one, and the list is locked while it saves. */
export function SaveSelect<T extends string>({ saveLabel, pendingLabel, onChange, ...select }: Omit<Parameters<typeof FormSelectMenu<T>>[0], "fullWidth" | "disabled"> & { saveLabel: string; pendingLabel: string }) {
  const [chosen, setChosen] = useState<{ value: T; saved: T }>({ value: select.initial, saved: select.initial });
  // A newly saved value starts the choice again.
  const value = chosen.saved === select.initial ? chosen.value : select.initial;
  return <div className="flex min-w-0 items-center gap-2">
    <div className="min-w-0 flex-1"><FormSelectMenu key={select.initial} {...select} fullWidth onChange={next => { setChosen({ value: next, saved: select.initial }); onChange?.(next); }} /></div>
    <IconAction action="save" variant="tonal" label={saveLabel} pendingLabel={pendingLabel} idle={value === select.initial} />
  </div>;
}
