const formatCount = new Intl.NumberFormat("en");

export function WritingWordCount({ count }: { count: number }) {
  return <p data-writing-word-count className="text-sm tabular-nums text-fg-secondary-elevated">
    {formatCount.format(count)} {count === 1 ? "word" : "words"}
  </p>;
}
