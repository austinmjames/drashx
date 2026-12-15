export function BookPagesLoading() {
  return <main aria-busy="true" aria-label="Loading book pages" className="mx-auto grid w-full max-w-3xl gap-8 px-4 py-8 sm:px-6">
    <div aria-hidden="true" className="grid gap-4">
      <div className="h-8 w-44 rounded bg-surface-elevated" />
      <div className="h-6 w-28 rounded bg-surface-elevated" />
      <div className="h-28 rounded border border-border-subtle bg-surface-elevated" />
      <div className="h-6 w-28 rounded bg-surface-elevated" />
      <div className="h-28 rounded border border-border-subtle bg-surface-elevated" />
    </div>
  </main>;
}
