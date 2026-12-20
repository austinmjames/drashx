export function profilePublicationIntent(previous, wantsPublished, wantsDiscovery) {
  const discoverable = wantsPublished && wantsDiscovery;
  return {
    published: wantsPublished,
    discoverable,
    expansion: wantsPublished && (!previous?.published || (discoverable && !previous.search_discoverable)),
    firstPublication: wantsPublished && !previous?.published,
  };
}

export function matchesPublicationChoice(formData, currentVersion) {
  const submitted = formData.getAll("profile_privacy_version");
  return !!currentVersion && submitted.length === 1 && submitted[0] === currentVersion;
}

export function profileColumnUnavailable(error, column) {
  return (error?.code === "42703" || error?.code === "PGRST204") &&
    typeof error.message === "string" && error.message.includes(column);
}
