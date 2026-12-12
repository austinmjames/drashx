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
              <label key={book.id} className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  name="bookId"
                  value={book.id}
                  defaultChecked={chosen.has(book.osisCode)}
                />
                {book.title}
              </label>
            ))}
          </div>
        </div>
      ))}
    </fieldset>
  );
}
