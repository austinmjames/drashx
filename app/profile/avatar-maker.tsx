"use client";

import type { ComponentProps } from "react";
import { ModalDialog } from "@/app/components/modal-dialog";
import { onDemand } from "@/app/components/on-demand";
import { Skeleton } from "@/app/components/skeleton";
import type { AvatarBuilder } from "./avatar-builder";

/** The artwork loads only for people who open the maker. */
const { warm, Part } = onDemand(() => import("./avatar-builder").then(module => module.AvatarBuilder), "The avatar maker could not be loaded.");
export { warm as warmAvatarMaker };

/** Opens its window at once, so a slow connection never leaves the tap unanswered. */
export function AvatarMaker(props: ComponentProps<typeof AvatarBuilder>) {
  return <Part {...props} frame={content => <ModalDialog title="Avatar" closeLabel="Close" onClose={props.onClose} className="!h-[calc(100dvh-1rem)] !max-h-[44rem] !w-[calc(100%-1rem)] !max-w-xl">{content}</ModalDialog>}
    fallback={<div role="status" className="grid justify-items-center gap-4"><span className="sr-only">Opening the avatar maker…</span><Skeleton className="size-32 !rounded-full sm:size-40" /><Skeleton className="h-11 w-full" /><Skeleton className="h-48 w-full" /></div>} />;
}
