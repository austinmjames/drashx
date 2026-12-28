import Form from "next/form";
import { SearchField } from "@/app/components/search-field";
import type { RelatedCollection } from "@/lib/related-passage-collection";
import { CollectionFilter } from "../collection-filter";

export function PassageSearch({ query, collection, explicit }: { query: string; collection: RelatedCollection; explicit: RelatedCollection | null }) {
  return <div className="flex min-w-0 items-center gap-1">
    <Form key={query} action="/research/passages" role="search" aria-label="Related passages" className="min-w-0 flex-1">
      {explicit && <input type="hidden" name="collection" value={explicit} />}
      <SearchField name="q" label="Verse" placeholder="Isaiah 40:3" defaultValue={query} />
    </Form>
    <CollectionFilter label="related passages" path="/research/passages" collection={collection} explicit={explicit} query={query?{q:query}:{}} />
  </div>;
}
