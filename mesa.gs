/**
 * Old Google Sheet web app. The page does not call this file.
 * Shared messages are the blocks in mesa.txt.
 *
 * Setup if you still want the sheet copy:
 * 1. Create a Google Sheet.
 * 2. Extensions > Apps Script, and replace the default file with this script.
 * 3. Deploy > New deployment > Web app.
 * 4. Execute as: Me. Who has access: Anyone.
 * 5. The page reads mesa.txt, not this deployment.
 *
 * The page calls this web app with GET. A browser POST follows a redirect
 * that drops the payload, so both list and save go through doGet.
 *
 * Columns are created on first use:
 * id, name, word, message, createdAt, updatedAt.
 * Delete a row in the sheet to keep it out of the closing reading.
 */
var NAME_MAX = 40;
var WORD_MAX = 24;
var MESSAGE_MAX = 240;
var ROW_CAP = 500;

function doGet(e) {
  var params = (e && e.parameter) || {};
  var action = params.action || "list";
  if (action === "save") return json_(saveFromParams_(params));
  if (action === "list") return json_(withLock_(function () {
    return { ok: true, entries: listEntries_() };
  }));
  return json_({ ok: false, error: "Unknown action" });
}

function doPost(e) {
  var params = (e && e.parameter) || {};
  var body = {};
  try {
    body = JSON.parse((e && e.postData && e.postData.contents) || "{}");
  } catch (err) {
    return json_({ ok: false, error: "Invalid JSON" });
  }
  if (!body.id && params.payload) return json_(saveFromParams_(params));
  return json_(saveEntry_(body));
}

function saveFromParams_(params) {
  try {
    return saveEntry_(JSON.parse(params.payload || "{}"));
  } catch (err) {
    return { ok: false, error: "Invalid payload" };
  }
}

function saveEntry_(raw) {
  return withLock_(function () {
    var entry = normalizeInput_(raw);
    if (!entry) return { ok: false, error: "Missing name, word, or message" };
    var sh = sheet_();
    var last = Math.max(sh.getLastRow(), 1);
    var ids = sh.getRange(1, 1, last, 1).getValues();
    var row = 0;
    var createdAt = "";
    var i;
    for (i = 0; i < ids.length; i++) {
      if (String(ids[i][0]) === entry.id) {
        row = i + 1;
        if (row > 1) createdAt = String(sh.getRange(row, 5).getValue() || "");
        break;
      }
    }
    var now = new Date().toISOString();
    if (!createdAt) createdAt = now;
    var values = [[entry.id, entry.name, entry.word, entry.message, createdAt, now]];
    if (!row) row = sh.getLastRow() + 1;
    sh.getRange(row, 1, 1, 6).setNumberFormat("@");
    sh.getRange(row, 1, 1, 6).setValues(values);
    return { ok: true, entries: listEntries_() };
  });
}

function sheet_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sh = ss.getSheetByName("Mesa");
  if (!sh) sh = ss.insertSheet("Mesa");
  if (sh.getLastRow() === 0) {
    sh.appendRow(["id", "name", "word", "message", "createdAt", "updatedAt"]);
  }
  return sh;
}

function listEntries_() {
  var sh = sheet_();
  var values = sh.getDataRange().getValues();
  var start = 0;
  if (values.length && String(values[0][0]) === "id") start = 1;
  var entries = [];
  var i;
  for (i = start; i < values.length && entries.length < ROW_CAP; i++) {
    var entry = normalizeRow_(values[i]);
    if (entry) entries.push(entry);
  }
  entries.sort(function (a, b) {
    return String(a.createdAt).localeCompare(String(b.createdAt));
  });
  return entries;
}

function normalizeInput_(raw) {
  if (!raw) return null;
  var id = String(raw.id || "").trim();
  if (!/^[a-zA-Z0-9-]{8,60}$/.test(id)) return null;
  var name = cleanText_(raw.name, NAME_MAX, false);
  var word = cleanText_(raw.word, WORD_MAX, false);
  var message = cleanText_(raw.message, MESSAGE_MAX, true);
  if (!name || !word || !message) return null;
  return { id: id, name: name, word: word, message: message };
}

function normalizeRow_(row) {
  var id = String(row[0] || "").trim();
  if (!/^[a-zA-Z0-9-]{8,60}$/.test(id)) return null;
  var name = cleanText_(row[1], NAME_MAX, false);
  var word = cleanText_(row[2], WORD_MAX, false);
  var message = cleanText_(row[3], MESSAGE_MAX, true);
  if (!name || !message) return null;
  return {
    id: id,
    name: name,
    word: word,
    message: message,
    createdAt: String(row[4] || ""),
    updatedAt: String(row[5] || "")
  };
}

function cleanText_(value, max, keepNewlines) {
  var text = String(value || "");
  if (keepNewlines) {
    text = text.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "");
    text = text.replace(/[^\S\n]+/g, " ");
  } else {
    text = text.replace(/[\u0000-\u001F]/g, "");
    text = text.replace(/\s+/g, " ");
  }
  text = text.trim();
  if (text.length > max) text = text.substring(0, max).trim();
  return text;
}

function withLock_(fn) {
  var lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    return fn();
  } finally {
    lock.releaseLock();
  }
}

function json_(payload) {
  return ContentService
    .createTextOutput(JSON.stringify(payload))
    .setMimeType(ContentService.MimeType.JSON);
}
