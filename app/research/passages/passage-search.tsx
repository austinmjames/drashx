"use client";

import Form from "next/form";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { SearchField } from "@/app/components/search-field";
import { ModalDialog } from "@/app/components/modal-dialog";
import { SelectMenu } from "@/app/components/select-menu";
import { actionButtonClass } from "@/app/components/action-button";
import { semanticIcons } from "@/app/components/semantic-icons";
import { type RelatedCollection, relatedCollectionOptions, relatedCollectionLabel, relatedCollectionHref, hasRelatedCollectionData } from "@/lib/related-passage-collection";

export function PassageSearch({ query, collection, explicit }: { query: string; collection: RelatedCollection; explicit: RelatedCollection | null }) {
  const [open, setOpen] = useState(false);
  const router = useRouter(), FilterIcon = semanticIcons.filter;
  const selected = relatedCollectionLabel(collection);
  function choose(next: RelatedCollection) {
    setOpen(false);
    if (next !== collection || explicit === null) router.push(relatedCollectionHref(query, next), { scroll: false });
  }
  return <>
    <div className="flex min-w-0 items-center gap-1">
      <Form key={query} action="/research/passages" role="search" aria-label="Related passages" className="min-w-0 flex-1">
        {explicit && <input type="hidden" name="collection" value={explicit} />}
        <SearchField name="q" label="Verse" placeholder="Isaiah 40:3" defaultValue={query} />
      </Form>
      <button type="button" aria-haspopup="dialog" aria-label={`Filter related passages, ${selected}`} title={`Filter: ${selected}`} onClick={() => setOpen(true)} className={actionButtonClass("quiet", true)}>
        <FilterIcon aria-hidden="true" className="size-5" />
        {collection !== "all" && <span aria-hidden="true" className="absolute end-0 top-0 grid size-5 place-items-center rounded-full bg-inverted text-xs text-fg-inverted">1</span>}
      </button>
    </div>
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
