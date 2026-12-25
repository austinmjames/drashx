// The avatar and project icon editors (#498). Synthetic; not part of the app.
import { useState } from "react";
import { createRoot } from "react-dom/client";
import { actionButtonClass } from "../../app/components/action-button";
import { GeminiAvatarArt } from "../../app/components/gemini-avatar-art";
import { CustomAvatarBuilder } from "../../app/profile/custom-avatar-builder";
import { ProjectBadgeSettings } from "../../app/projects/[slug]/project-badge-settings";
import { blankExpandedAvatar, randomCustomAvatar, redesignedAvatar } from "../../lib/custom-avatar";

const start = redesignedAvatar(blankExpandedAvatar);
const samples = Array.from({ length: 12 }, () => randomCustomAvatar(start));
function Demo() {
  const [open, setOpen] = useState(false);
  return <div className="grid min-w-0 gap-4 p-4">
    <button id="avatar" type="button" className={`${actionButtonClass("primary")} w-fit`} onClick={() => setOpen(true)}>Edit avatar</button>
    <ProjectBadgeSettings slug="synthetic" name="Synthetic project" richIconsReady />
    <div className="flex flex-wrap gap-2">{samples.map((recipe, i) => <GeminiAvatarArt key={i} recipe={recipe} className="size-20" />)}</div>
    {open && <CustomAvatarBuilder redesign initial={samples[0]} onApply={() => setOpen(false)} onDismiss={() => setOpen(false)} />}
  </div>;
}
createRoot(document.getElementById("root")!).render(<Demo />);
