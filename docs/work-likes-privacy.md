# Likes on published work: privacy text (#271)

The owner approved likes on published work on 2027-01-01. They stay off until this text is reviewed and published in the Privacy Policy and staging QA has passed.

## Draft text (not published)

> **Likes.** If you like a published commentary or article, we keep a record that your account liked it, so you can take it back and nobody counts twice. Authors see only a total, never who liked their work, and choose whether readers see it on the work or on their profile. We also keep the number of likes you gave on the last day you liked something, to apply a daily limit. Your like is deleted when you take it back, when the work changes, is unpublished or its project is hidden, or when you delete your account.

## Before switching on

1. Check the draft against the migration, `20270101032300_public_work_likes.sql`.
2. Decide whether this needs a new policy version, which would ask every member to accept again. It could share one version with the text for feature counts (#812).
3. Publish the text, then set `private.work_like_controls.enabled` to true.
