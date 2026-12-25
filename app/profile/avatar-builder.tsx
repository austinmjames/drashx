"use client";

import { AvatarArt } from "@/app/components/avatar-art";
import { LookBuilder, type LookField, type LookGroup } from "@/app/components/look-builder";
import { ProfileAvatar } from "@/app/components/profile-avatar";
import { avatarOptions, hatHidesEars, hatHidesHair, shuffleAvatar, startingAvatar, type Avatar, type AvatarField } from "@/lib/avatar";

const tiles = (key: AvatarField, label: string): LookField<Avatar> => ({ key, label, options: avatarOptions[key] });
const colors = (key: AvatarField, label: string, paint: (value: string) => string): LookField<Avatar> => ({ key, label, options: avatarOptions[key], swatch: paint });
const cloth = (value: string) => value === "white" ? "var(--art-white)" : `var(--hue-${value})`, hair = (value: string) => `var(--hair-${value})`;

function groups(avatar: Avatar): LookGroup<Avatar>[] {
  const bald = avatar.hair === "none" && avatar.beard === "none" && avatar.sidelocks === "none";
  return [
    { key: "face", label: "Face", fields: [colors("skin", "Skin", value => `var(--skin-${value})`), tiles("face", "Shape"), tiles("nose", "Nose"), tiles("mouth", "Mouth"), tiles("marks", "Marks")] },
    { key: "eyes", label: "Eyes", fields: [tiles("eyes", "Eyes"), tiles("brows", "Eyebrows"), tiles("glasses", "Glasses")] },
    { key: "hair", label: "Hair", fields: [...(bald ? [] : [colors("hairColor", "Color", hair)]), tiles("hair", "Style"), tiles("beard", "Beard"), tiles("sidelocks", "Sidelocks")] },
    { key: "hat", label: "Hat", fields: [...(avatar.hat === "none" ? [] : [colors("hatColor", "Color", cloth)]), tiles("hat", "Style")] },
    { key: "outfit", label: "Outfit", fields: [colors("outfitColor", "Color", cloth), tiles("outfit", "Style")] },
    { key: "extras", label: "Extras", fields: [tiles("ears", "Ears")] },
    { key: "background", label: "Background", fields: [colors("background", "Background", value => `var(--hue-${value}-soft)`)] },
  ];
}
/** Choosing something a hat would cover takes the hat off, so a choice always shows. */
function change(avatar: Avatar, next: Partial<Avatar>): Avatar {
  const covered = (next.hair && hatHidesHair(avatar.hat)) || ((next.ears || next.sidelocks) && hatHidesEars(avatar.hat));
  return { ...avatar, ...next, ...(covered ? { hat: "none" as const } : {}) };
}
export function AvatarBuilder({ initial, saving, error, onSave, onClose }: { initial: Avatar | null; saving?: boolean; error?: string; onSave: (avatar: Avatar | null) => void; onClose: () => void }) {
  return <LookBuilder title="Avatar" note="Everyone can see it." initial={initial ?? startingAvatar} isDefault={!initial} fallback={startingAvatar} groups={groups} change={change} shuffle={value => shuffleAvatar(value)}
    draw={(avatar, className) => <AvatarArt avatar={avatar} className={className} />} drawDefault={className => <ProfileAvatar style={null} className={className} />} saving={saving} error={error} onSave={onSave} onClose={onClose} />;
}
