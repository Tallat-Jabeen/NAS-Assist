# Saving leads to a Google Sheet (optional)

1. Create a Google Sheet with the header row: `time, channel, name, phone, course_interest, language, summary`.
2. Extensions > Apps Script, paste:

```js
function doPost(e) {
  const d = JSON.parse(e.postData.contents);
  SpreadsheetApp.getActiveSpreadsheet().getActiveSheet().appendRow([
    d.time, d.channel, d.name, "'" + d.phone, d.course_interest, d.language, d.summary
  ]);
  return ContentService.createTextOutput("ok");
}
```
3. Deploy > New deployment > Web app > Execute as: Me, Access: Anyone. Copy the URL to `SHEETS_WEBHOOK_URL`.
4. Restrict who can open the Sheet itself: it contains students' phone numbers.
