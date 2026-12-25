"use client";

import { useMemo } from "react";
import { LookBuilder, type LookField, type LookGroup } from "@/app/components/look-builder";
import { AvatarImage, ProfileAvatar } from "@/app/components/profile-avatar";
import { avatarOptions, hatCovers, shuffleAvatar, startingAvatar, type Avatar, type AvatarField } from "@/lib/avatar";
import { avatarDataUrl, type AvatarView } from "@/lib/avatar-svg";
import { artWhite, hairColors, hues, skins, type Hue } from "@/lib/site-palette";

const tiles = (key: AvatarField, label: string): LookField<Avatar> => ({ key, label, options: avatarOptions[key] });
const slider = (key: AvatarField, label: string): LookField<Avatar> => ({ key, label, options: avatarOptions[key], slider: true });
const colors = (key: AvatarField, label: string, paint: (value: string) => string): LookField<Avatar> => ({ key, label, options: avatarOptions[key], swatch: paint });
const cloth = (value: string) => value === "white" ? artWhite : hues[value as Hue][1];
const hairColor = colors("hairColor", "Color", value => hairColors[value as keyof typeof hairColors]);
/** The part of the picture each tile shows. */
const views: Partial<Record<string, AvatarView>> = { marks: "face", mouth: "face", beard: "face", mustache: "face", glasses: "face", eyes: "eyes", brows: "eyes", hair: "head", sidelocks: "head", hat: "head", ears: "ears", outfit: "outfit", necklace: "neck" };

function groups(avatar: Avatar): LookGroup<Avatar>[] {
  return [
    { key: "face", label: "Face", fields: [colors("skin", "Skin", value => skins[value as keyof typeof skins]), tiles("face", "Shape"), slider("age", "Age"), slider("blush", "Blush"), slider("noseSize", "Nose"), tiles("marks", "Marks")] },
    { key: "hair", label: "Hair", fields: [...(avatar.hair === "none" ? [] : [hairColor]), tiles("hair", "Style")] },
    { key: "eyes", label: "Eyes", fields: [tiles("eyes", "Eyes"), slider("eyeSize", "Size"), tiles("brows", "Eyebrows"), slider("browHeight", "Height")] },
    { key: "mouth", label: "Mouth", fields: [tiles("mouth", "Mouth"), slider("mouthSize", "Size")] },
    { key: "beard", label: "Beard", fields: [...(avatar.beard === "none" && avatar.mustache === "none" && avatar.sidelocks === "none" ? [] : [hairColor]), tiles("beard", "Beard"), tiles("mustache", "Mustache"), tiles("sidelocks", "Sidelocks")] },
    { key: "hat", label: "Hat", fields: [...(["none", "crown", "tiara"].includes(avatar.hat) ? [] : [colors("hatColor", "Color", cloth)]), tiles("hat", "Style")] },
    { key: "outfit", label: "Outfit", fields: [...(avatar.outfit === "tallit" ? [] : [colors("outfitColor", "Color", cloth)]), tiles("outfit", "Style")] },
    { key: "glasses", label: "Glasses", fields: [tiles("glasses", "Glasses")] },
    { key: "extras", label: "Extras", fields: [tiles("ears", "Ears"), tiles("necklace", "Necklace"), tiles("extra", "More"), colors("background", "Background", value => hues[value as Hue][0])] },
  ];
}
/** Choosing something a wrap would cover takes the wrap off, so a choice always shows. */
function change(avatar: Avatar, next: Partial<Avatar>): Avatar {
  const covered = hatCovers(avatar.hat) && [next.hair, next.ears, next.sidelocks].some(value => value && value !== "none");
  return { ...avatar, ...next, ...(covered ? { hat: "none" as const } : {}) };
}
/** Drawn here, not fetched, so a change shows at once. */
function Drawing({ avatar, className, view }: { avatar: Avatar; className: string; view?: AvatarView }) {
  const src = useMemo(() => avatarDataUrl(avatar, view), [avatar, view]);
  return <AvatarImage src={src} className={className} />;
}
export function AvatarBuilder({ initial, saving, error, onSave, onClose }: { initial: Avatar | null; saving?: boolean; error?: string; onSave: (avatar: Avatar | null) => void; onClose: () => void }) {
  return <LookBuilder title="Avatar" note="Everyone can see it." initial={initial ?? startingAvatar} isDefault={!initial} fallback={startingAvatar} groups={groups} change={change} shuffle={value => shuffleAvatar(value)}
    draw={(avatar, className, field) => <Drawing avatar={avatar} className={className} view={field ? views[field] : undefined} />} drawDefault={className => <ProfileAvatar style={null} className={className} />} saving={saving} error={error} onSave={onSave} onClose={onClose} />;
}
