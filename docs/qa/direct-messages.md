# Private messages (#272)

Off by default for the site and for every person. Nothing appears in the app until the owner turns it on.

## Rules

- **Who can write to me:** No one (default), Friends (you follow each other), Followers (they follow you), or Everyone signed in.
- The first message is a request. The sender can write once until it is accepted.
- Accepting allows both people to keep writing, even if the setting narrows later. "No one" or a block stops new messages at once. Old messages stay readable to both people.
- A block in either direction gives the same wording as any other reason. A declined request still reads "Request sent" to the sender, and only the person who declined can start again.
- Limits: 10 new requests a day, 20 messages a minute, 500 a day, 2,000 characters each. Plain text only.
- Muting removes a conversation from the unread count.
- Reporting copies that one message and the reason to `private.message_reports`. Site administrators read it at **Settings → Admin** (`/admin`): the copied message, the reason and both usernames, never the rest of the conversation.
- Messages are never emailed, searched, put in a feed or sent to analytics. Deleting an account deletes its conversations for both people.

## Turning it on

1. Apply `supabase/migrations/20261224215000_direct_messages.sql`.
2. Following and blocking must already be on. Messages stay hidden while blocking is off.
3. Apply `supabase/migrations/20261224217000_message_report_admin.sql`, then add an administrator in the Supabase SQL editor with the account's own email:
   `insert into private.site_admins(user_id) select id from auth.users where lower(email) = lower('<account email>');`
   It should say one row was added. To remove one, delete the row. No page or app function can add an administrator.
4. Once this app version is live, publish the updated Privacy Policy by running `supabase/publish/2026-12-24.1-privacy.sql`. Not before: older app code does not know the new version and would stop sign-up. Everyone is then asked to accept it.
5. Run `update private.direct_message_controls set enabled = true;`. Set it to `false` to hide everything again without losing data.

## Checked

`supabase/tests/direct_messages.sql` and `scripts/verify-direct-messages.ts`. A browser run with three made-up people at 390, 768 and 1280px covered: setting, request, unread count, accept, reply, report, an outsider opening the link, mute, and a block from both sides.
