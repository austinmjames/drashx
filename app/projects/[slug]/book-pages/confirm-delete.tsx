"use client";

export function ConfirmDelete({ title, className }: { title: string; className: string }) {
  return <button className={className} name="action" value="delete" onClick={(event) => {
    if (!window.confirm(`Delete “${title}”? This can’t be undone.`)) event.preventDefault();
  }}>Delete</button>;
}
