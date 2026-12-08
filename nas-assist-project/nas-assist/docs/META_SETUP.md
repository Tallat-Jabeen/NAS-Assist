# Connecting Meta channels (Week 1 to 3 checklist)

Start the verification steps in Week 1: approvals are the most common cause of delay.

## 1. Accounts
- Facebook Page for the college, owned by a Meta Business account (business.facebook.com).
- Instagram **professional** account linked to that Page.
- A phone number for WhatsApp Business that is not already registered on a personal WhatsApp.
- Business verification in Meta Business Settings (needed for full messaging access).

## 2. Create the Meta app
1. developers.facebook.com > My Apps > Create App > type **Business**.
2. Add products: **Messenger**, **Instagram** (messaging), **WhatsApp**, and **Webhooks**.
3. Copy the **App Secret** (Settings > Basic) into `META_APP_SECRET`.

## 3. Webhook
In the app dashboard > Webhooks, set the callback URL to `https://YOUR-SERVER/webhooks/meta` and the
verify token to the value of `META_VERIFY_TOKEN`. Subscribe the objects to these fields:

| Object | Fields |
|---|---|
| Page | `messages` |
| Instagram | `messages`, `comments` |
| WhatsApp Business Account | `messages` |

## 4. Tokens and ids (put them in .env)
- **Messenger**: generate a Page access token > `FB_PAGE_ACCESS_TOKEN`. Needs `pages_messaging`.
- **Instagram**: Page token of the linked Page > `INSTAGRAM_ACCESS_TOKEN`; the Instagram professional
  account id > `INSTAGRAM_ACCOUNT_ID`. Permissions: `instagram_basic`, `instagram_manage_messages`,
  `instagram_manage_comments`, `pages_manage_metadata`.
- **WhatsApp**: create a System User in Business Settings, give it the WhatsApp asset and generate a
  permanent token > `WHATSAPP_ACCESS_TOKEN`; Phone number ID (WhatsApp > API Setup) > `WHATSAPP_PHONE_NUMBER_ID`.

## 5. App Review
In development mode only people with a role on the app can message the bot. For the public, submit the
permissions above for App Review (with a short screen recording) and switch the app to Live mode.
For the management demo, add staff and testers as app roles and demo in development mode.

## 6. Test
1. Send a DM from a tester account to Instagram, Messenger and WhatsApp.
2. Comment "price" on an Instagram post: the agent replies publicly and sends the details by DM.
3. Open `/admin/leads` after a handover test.

Note: a private reply to a comment can be sent once per comment, within 7 days, and the student must
answer before the bot can send more messages (Meta's rules). Messenger and Instagram also limit free-form
replies to 24 hours after the student's last message.
