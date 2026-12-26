"use client";

import { useMemo } from "react";
import { LookBuilder, lookName, type LookField, type LookGroup } from "@/app/components/look-builder";
import { AvatarImage, ProfileAvatar } from "@/app/components/profile-avatar";
import { avatarOptions, hatCovers, hatCoversEars, selectableAvatarExtras, shuffleAvatar, startingAvatar, type Avatar, type AvatarField } from "@/lib/avatar";
import { avatarDataUrl, type AvatarView } from "@/lib/avatar-svg";
import { clothColors, hairColors, hues, lipColors, skins, type Hue } from "@/lib/site-palette";

const tiles = (key: AvatarField, label: string): LookField<Avatar> => ({ key, label, options: key === "extra" ? selectableAvatarExtras : avatarOptions[key] });
const slider = (key: AvatarField, label: string): LookField<Avatar> => ({ key, label, options: avatarOptions[key], slider: true });
const colors = (key: AvatarField, label: string, paint: (value: string) => string): LookField<Avatar> => ({ key, label, options: avatarOptions[key], swatch: paint });
const cloth = (key: AvatarField, label: string) => colors(key, label, value => clothColors[value as keyof typeof clothColors]);
const hairs = (key: AvatarField) => colors(key, "Color", value => hairColors[value as keyof typeof hairColors]);
/** The part of the picture each tile shows. */
const views: Partial<Record<string, AvatarView>> = { marks: "face", mouth: "face", beard: "face", mustache: "face", glasses: "face", eyes: "eyes", brows: "eyes", hair: "head", sidelocks: "head", hat: "head", ears: "ears", outfit: "outfit", necklace: "neck" };

function groups(avatar: Avatar): LookGroup<Avatar>[] {
  return [
    { key: "face", label: "Face", fields: [colors("skin", "Skin", value => skins[value as keyof typeof skins]), tiles("face", "Shape"), slider("age", "Age"), slider("blush", "Blush"), slider("noseSize", "Nose"), tiles("marks", "Marks")] },
    { key: "hair", label: "Hair", fields: [...(avatar.hair === "none" && avatar.sidelocks === "none" ? [] : [hairs("hairColor")]), tiles("hair", "Style"), tiles("sidelocks", "Sidelocks")] },
    { key: "eyes", label: "Eyes", fields: [tiles("eyes", "Eyes"), slider("eyeSize", "Size"), tiles("brows", "Eyebrows"), slider("browHeight", "Height")] },
    { key: "mouth", label: "Mouth", fields: [colors("lipColor", "Lipstick", value => lipColors[value as keyof typeof lipColors]), tiles("mouth", "Mouth"), slider("mouthSize", "Size")] },
    { key: "beard", label: "Beard", fields: [...(avatar.beard === "none" && avatar.mustache === "none" ? [] : [hairs("beardColor")]), { ...tiles("beard", "Beard"), name: value => value === "shadow" ? "Five o’clock shadow" : lookName(value) }, tiles("mustache", "Mustache")] },
    { key: "hat", label: "Hat", fields: [...(["none", "crown", "tiara"].includes(avatar.hat) ? [] : [cloth("hatColor", "Color"), cloth("hatSecond", "Second color")]), tiles("hat", "Style")] },
    { key: "outfit", label: "Outfit", fields: [cloth("outfitColor", "Color"), ...(avatar.outfit === "clerical" ? [] : [cloth("outfitSecond", "Second color")]), tiles("outfit", "Style")] },
    { key: "glasses", label: "Glasses", fields: [...(avatar.glasses === "none" ? [] : [cloth("glassesColor", "Color"), cloth("glassesSecond", "Second color")]), tiles("glasses", "Style")] },
    { key: "extras", label: "Extras", fields: [tiles("ears", "Ears"), tiles("necklace", "Necklace"), { ...tiles("extra", "More"), name: value => value === "name-tag" ? "White name tag" : lookName(value) }, colors("background", "Background", value => hues[value as Hue][0])] },
  ];
}
/** Choosing something a wrap would cover takes the wrap off, so a choice always shows. */
function change(avatar: Avatar, next: Partial<Avatar>): Avatar {
  const chosen = (value?: string) => Boolean(value && value !== "none");
  const covered = hatCovers(avatar.hat) && (chosen(next.hair) || chosen(next.sidelocks)) || hatCoversEars(avatar.hat) && chosen(next.ears);
  // Until there is a beard to see, its color follows the hair. After that each keeps its own.
  const beardColor = next.hairColor && avatar.beard === "none" && avatar.mustache === "none" ? { beardColor: next.hairColor } : {};
  return { ...avatar, ...beardColor, ...next, ...(covered ? { hat: "none" as const } : {}) };
}
/** Each tile shows its own answer, without what would hide it. */
const uncovered: Partial<Record<string, Partial<Avatar>>> = { beard: { mustache: "none" }, mustache: { beard: "none" }, eyes: { glasses: "none" }, brows: { glasses: "none" } };
/** Drawn here, not fetched, so a change shows at once. */
function Drawing({ avatar, className, view }: { avatar: Avatar; className: string; view?: AvatarView }) {
  const src = useMemo(() => avatarDataUrl(avatar, view), [avatar, view]);
  return <AvatarImage src={src} className={className} />;
}
export function AvatarBuilder({ initial, saving, error, onSave, onClose }: { initial: Avatar | null; saving?: boolean; error?: string; onSave: (avatar: Avatar | null) => void; onClose: () => void }) {
  return <LookBuilder title="Avatar" note="Everyone can see it." initial={initial ?? startingAvatar} isDefault={!initial} fallback={startingAvatar} groups={groups} change={change} shuffle={value => shuffleAvatar(value)}
    draw={(avatar, className, field) => <Drawing avatar={field && uncovered[field] ? { ...avatar, ...uncovered[field] } : avatar} className={className} view={field ? views[field] : undefined} />} drawDefault={className => <ProfileAvatar style={null} className={className} />} saving={saving} error={error} onSave={onSave} onClose={onClose} />;
}
