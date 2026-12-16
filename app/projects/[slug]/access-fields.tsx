"use client";

import { useId, useState } from "react";
import { accountControlClass } from "@/app/components/account-fields";
import {
  isProjectAccessLevel,
  PROJECT_ACCESS_LABELS,
  PROJECT_ACCESS_LEVELS,
  PROJECT_PERMISSION_KEYS,
  PROJECT_PERMISSION_LABELS,
  type ProjectAccessLevel,
  type ProjectPermission,
} from "@/lib/project-access";

const accessDescriptions: Record<ProjectAccessLevel, string> = {
  read_only: "Read the project without editing or replying.",
  reply_only: "Add replies and edit or delete their own replies.",
  full_editor: "Edit translations and project details, write commentary and replies, and manage their own posts.",
  admin: "Edit the project and moderate anyone’s project commentary and replies. Only the owner manages access.",
  custom: "Choose exactly what this collaborator can do.",
};

export function AccessFields({ initial = "full_editor", selected = [], granularAccess }: {
  initial?: ProjectAccessLevel;
  selected?: readonly ProjectPermission[];
  granularAccess: boolean;
}) {
  const id = useId();
  const [level, setLevel] = useState<ProjectAccessLevel>(initial);
  const [custom, setCustom] = useState<readonly ProjectPermission[]>(selected);
  return (
    <div className="grid min-w-0 gap-3">
      <div className="grid gap-1">
        <label htmlFor={id} className="text-sm font-medium">Access level</label>
        <select id={id} name="accessLevel" value={level} aria-describedby={`${id}-description`} className={accountControlClass}
          onChange={(event) => {
            if (isProjectAccessLevel(event.currentTarget.value)) setLevel(event.currentTarget.value);
          }}>
          {(granularAccess ? PROJECT_ACCESS_LEVELS : ["full_editor", "read_only"] as const).map((item) => (
            <option key={item} value={item}>{PROJECT_ACCESS_LABELS[item]}</option>
          ))}
        </select>
        <p id={`${id}-description`} className="text-sm text-fg-secondary">{accessDescriptions[level]}</p>
      </div>
      {level === "custom" && granularAccess ? (
        <fieldset className="grid gap-1 rounded-xl border border-border-subtle px-3 pb-2 sm:grid-cols-2">
          <legend className="px-1 text-sm font-medium">Custom permissions</legend>
          {PROJECT_PERMISSION_KEYS.map((permission) => (
            <label key={permission} className="flex min-h-11 cursor-pointer items-center gap-3 text-sm">
              <input type="checkbox" name="permissions" value={permission} checked={custom.includes(permission)}
                className="size-5 shrink-0 accent-md-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring"
                onChange={(event) => {
                  const checked = event.currentTarget.checked;
                  setCustom((previous) => checked ? [...previous, permission] : previous.filter((key) => key !== permission));
                }} />
              {PROJECT_PERMISSION_LABELS[permission]}
            </label>
          ))}
        </fieldset>
      ) : null}
    </div>
  );
}
