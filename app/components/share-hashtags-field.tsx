"use client";

import { useState } from "react";
import { HASHTAG_LENGTH, STORED_HASHTAG_LIMIT, storedHashtag, withHashtags } from "@/lib/share-hashtags";
import { TagBox } from "./tag-box";

/** Hashtags saved with a share link. They fill the link's two stored places in the order shown. */
export function ShareHashtagsField({ initial }: { initial: readonly string[] }) {
  const [tags, setTags] = useState(() => withHashtags([], initial.join(","), STORED_HASHTAG_LIMIT));
  return <div role="group" aria-label="Hashtags" className="grid min-w-0 gap-1 text-sm">
    <TagBox noun="hashtag" mark="#" tags={tags} limit={STORED_HASHTAG_LIMIT} length={HASHTAG_LENGTH} note="Anyone with the link can see these. #drashx is always added."
      onAdd={typed => setTags(withHashtags(tags, storedHashtag(typed), STORED_HASHTAG_LIMIT))} onRemove={tag => setTags(tags.filter(other => other !== tag))} />
    <input type="hidden" name="religionTag" value={tags[0] ?? ""} /><input type="hidden" name="projectTag" value={tags[1] ?? ""} />
  </div>;
}
