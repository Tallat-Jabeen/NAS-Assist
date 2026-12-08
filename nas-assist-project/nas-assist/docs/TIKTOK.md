# TikTok: status and workaround

The plan says: connect TikTok DMs and comments "where the platform allows it, otherwise document the
limitation and a workaround". As of writing, TikTok does not offer a general public API for businesses to
read and answer direct messages or comments automatically. Business messaging access exists only through
approved partner programmes and varies by country. **Verify the current options in Week 1** (TikTok for
Business, Business Messaging, and your country's availability) before promising this to management.

## Recommended workaround (works today)
1. Put the website chat link or a WhatsApp click-to-chat link in the TikTok bio
   (`https://wa.me/<number>`).
2. Pin a comment on each video: "Fees and details: message us on WhatsApp or our website chat".
3. Add a call to action in video captions and on screen.
4. Staff answer TikTok DMs manually; use the 30-question Q&A sheet as copy-paste replies.
5. If TikTok partner access is approved later, add a new route next to `src/routes/meta.js` that
   calls `handleIncoming({ channel: 'tiktok', userId, text, eventId, send })`. Nothing else changes.
