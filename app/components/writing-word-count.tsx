const formatCount = new Intl.NumberFormat("en");

/** Shown once there is something to count. */
export function WritingWordCount({ count }: { count: number }) {
  return count > 0 && <span data-writing-word-count className="tabular-nums">{formatCount.format(count)} {count === 1 ? "word" : "words"}</span>;
}
