"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { ModalDialog } from "@/app/components/modal-dialog";
import { SelectMenu } from "@/app/components/select-menu";
import { actionButtonClass } from "@/app/components/action-button";
import { semanticIcons } from "@/app/components/semantic-icons";
import { type RelatedCollection, relatedCollectionOptions, relatedCollectionLabel, hasRelatedCollectionData } from "@/lib/related-passage-collection";

export function CollectionFilter({ collection, explicit, label, path, query = {} }: { collection: RelatedCollection; explicit: RelatedCollection | null; label: string; path: string; query?: Record<string,string> }) {
  const [open, setOpen] = useState(false);
  const router = useRouter(), FilterIcon = semanticIcons.filter;
  const selected = relatedCollectionLabel(collection);
  function choose(next: RelatedCollection) {
    setOpen(false);
    if (next === collection && explicit !== null) return;
    const params = new URLSearchParams(query);
    params.set("collection", next);
    router.push(path + "?" + params, { scroll: false });
  }
  return <>
    <button type="button" aria-haspopup="dialog" aria-label={`Filter ${label}, ${selected}`} title={`Filter: ${selected}`} onClick={() => setOpen(true)} className={actionButtonClass("quiet", true)}>
      <FilterIcon aria-hidden="true" className="size-5" />
      {collection !== "all" && <span aria-hidden="true" className="absolute end-0 top-0 grid size-5 place-items-center rounded-full bg-inverted text-xs text-fg-inverted">1</span>}
    </button>
    {open && <ModalDialog title="Filter" sheet closeLabel="Close" onClose={() => setOpen(false)}>
      <div className="grid gap-2 pb-2">
        <span className="text-sm font-medium" aria-hidden="true">Collection</span>
        <SelectMenu label="Collection" fullWidth value={collection} options={relatedCollectionOptions} onChange={choose} />
        <p className="text-xs text-fg-secondary">Related links currently cover the Hebrew Bible and New Testament. Other collections will appear in results when links are available.</p>
        {collection !== "all" && <button type="button" onClick={() => choose("all")} className={`${actionButtonClass("quiet")} -ms-2 justify-self-start`}>Clear filter</button>}
        {!hasRelatedCollectionData(collection) && <p role="status" className="text-sm text-fg-secondary">No linked passages have been added for this collection yet.</p>}
      </div>
    </ModalDialog>}
  </>;
}
