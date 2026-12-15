export type CatalogBook = {
  id: number;
  title: string;
  osisCode: string;
  sortOrder: number;
  workId: number;
  workTitle: string;
};

export function BookPicker({
  books,
  selected,
}: {
  books: CatalogBook[];
  selected: string[];
}) {
  const chosen = new Set(selected);
  const groups = new Map<string, CatalogBook[]>();
  for (const book of books) {
    const list = groups.get(book.workTitle) ?? [];
    list.push(book);
    groups.set(book.workTitle, list);
  }

  if (books.length === 0) {
    return (
      <p className="text-sm leading-6 text-zinc-600 dark:text-zinc-400">
        No books are in the catalog yet. Apply the database migration, which seeds Genesis,
        Matthew, and the rest of the canon.
      </p>
    );
  }

  return (
    <fieldset className="flex flex-col gap-4">
      <legend className="text-sm font-medium">Books</legend>
      {[...groups.entries()].map(([title, group]) => (
        <div key={title} className="flex flex-col gap-2">
          <p className="text-xs tracking-wide text-zinc-500">{title}</p>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {group.map((book) => (
              <label key={book.id} className="flex min-h-11 min-w-0 cursor-pointer items-center gap-2 rounded-xl border border-border-control bg-surface px-2 py-1.5 text-sm">
                <input
                  type="checkbox"
                  className="size-4 shrink-0"
                  name="bookId"
                  value={book.id}
                  defaultChecked={chosen.has(book.osisCode)}
                />
                <span className="min-w-0 wrap-anywhere">{book.title}</span>
              </label>
            ))}
          </div>
        </div>
      ))}
    </fieldset>
  );
}
