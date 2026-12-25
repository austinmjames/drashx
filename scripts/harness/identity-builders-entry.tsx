// The avatar and project icon makers (#332). Synthetic; not part of the app.
import { useState } from "react";
import { createRoot } from "react-dom/client";
import { actionButtonClass } from "../../app/components/action-button";
import { AvatarImage } from "../../app/components/profile-avatar";
import { AvatarBuilder } from "../../app/profile/avatar-builder";
import { ProjectBadgeSettings } from "../../app/projects/[slug]/project-badge-settings";
import { shuffleAvatar, startingAvatar } from "../../lib/avatar";
import { avatarDataUrl } from "../../lib/avatar-svg";

const samples = Array.from({ length: 12 }, () => shuffleAvatar(startingAvatar));
function Demo() {
  const [open, setOpen] = useState(false);
  return <div className="grid min-w-0 gap-4 p-4">
    <button id="avatar" type="button" className={`${actionButtonClass("primary")} w-fit`} onClick={() => setOpen(true)}>Edit avatar</button>
    <ProjectBadgeSettings slug="synthetic" name="Synthetic project" />
    <div className="flex flex-wrap gap-2">{samples.map((avatar, i) => <AvatarImage key={i} src={avatarDataUrl(avatar)} className="size-20" />)}</div>
    {open && <AvatarBuilder initial={samples[0]} onSave={() => setOpen(false)} onClose={() => setOpen(false)} />}
  </div>;
}
createRoot(document.getElementById("root")!).render(<Demo />);
