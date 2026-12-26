"use client";

import { useId, useState } from "react";
import { SelectMenu } from "@/app/components/select-menu";
import { startValue, startSummary, type StartTranslation } from "@/lib/start-translations";

/** Optional: begin with verses from a named translation in a project you own (#670). */
export function StartFrom({ choices }: { choices: StartTranslation[] }) {
  const [value, setValue] = useState(""), help = useId();
  const chosen = choices.find(choice => startValue(choice) === value);
  return <div className="grid min-w-0 gap-1">
    <span aria-hidden="true" className="text-sm font-medium">Start from</span>
    <SelectMenu label="Start from" name="startFrom" fullWidth value={value} onChange={setValue} descriptionId={chosen ? help : undefined}
      options={[{ value: "", label: "Original text" }, ...choices.map(choice => ({ value: startValue(choice), label: `${choice.name} · ${choice.work} · ${choice.project}` }))]} />
    {chosen && <p id={help} className="text-[13px] leading-5 text-fg-secondary">{startSummary(chosen)}</p>}
  </div>;
}
