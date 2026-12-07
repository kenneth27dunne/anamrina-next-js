/**
 * Google Apps Script web app that receives website form submissions and saves
 * them to this spreadsheet. Setup: docs/register-interest-setup.md
 *
 * Script properties (Project Settings > Script properties):
 *   SECRET         Same value as SHEET_WEBHOOK_SECRET on the website. Run setup()
 *                  once to generate it.
 *   DRAW_SHEET_ID  The separate prize draw settings spreadsheet. Run
 *                  setupDrawSheet() once to create it.
 *   TEST_SHEET_ID  The separate spreadsheet for test-site rows ("TEST - ..."
 *                  tabs), so they never show in the live leads Sheet. Run
 *                  setupTestSheet() once to create it and move the old tabs.
 *
 * For each new row, Gmail emails a short alert to the comma-separated list the
 * website sends (its SHEET_NOTIFY_TO setting). That alert doesn't depend on the
 * website's own email server.
 */

// Run once from the editor: creates a random SECRET if there isn't one yet.
function setup() {
  var props = PropertiesService.getScriptProperties();
  if (!props.getProperty('SECRET')) {
    props.setProperty('SECRET', Utilities.getUuid().replace(/-/g, '') + Utilities.getUuid().replace(/-/g, ''));
  }
  SpreadsheetApp.getActiveSpreadsheet().getId();
  MailApp.getRemainingDailyQuota();
  console.log('Setup done. Copy SECRET from Project Settings > Script properties.');
}

function doPost(e) {
  try {
    var payload = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    var props = PropertiesService.getScriptProperties();

    if (!props.getProperty('SECRET') || payload.secret !== props.getProperty('SECRET')) {
      return json_({ ok: false, error: 'unauthorized' });
    }

    var form = String(payload.form || 'Submissions').slice(0, 60);
    var fields = payload.fields || {};

    var lock = LockService.getScriptLock();
    lock.waitLock(20000);
    try {
      appendRow_(form, fields);
    } finally {
      lock.releaseLock();
    }

    notify_(String(payload.notify || ''), form, fields, targetSpreadsheet_(form));
    return json_({ ok: true });
  } catch (err) {
    return json_({ ok: false, error: String(err && err.message || err) });
  }
}

// GET with no parameters: health check used by /api/form-health (proves the
// script runs and can open the Sheet).
// GET ?draw=1 (or ?draw=TEST on test sites): the prize draw settings for /win.
function doGet(e) {
  try {
    SpreadsheetApp.getActiveSpreadsheet().getId();
    var draw = e && e.parameter && e.parameter.draw;
    if (draw) {
      return json_({ ok: true, draw: readDrawSettings_(draw === '1' ? '' : String(draw).slice(0, 20)) });
    }
    return json_({ ok: true });
  } catch (err) {
    return json_({ ok: false, error: String(err && err.message || err) });
  }
}

// Prize draws live in their own spreadsheet, "Anamrina Prize Draw Settings",
// kept apart from the leads. Its ID is the DRAW_SHEET_ID script property, set by
// setupDrawSheet(). Each site reads its own tab: "Prize draws", or
// "TEST - Prize draws" for the test site.
//
// One row per draw. The draw that is running today (start date <= today <= end
// date, Irish time) is shown on /win. Future draws can be added in advance.
// The Prize column is for staff only: the website never names the prize, so it
// can change at the last minute.
var DRAW_HEADERS_ = ['Draw name', 'Prize (not shown on the website)', 'Start date', 'End date', 'Status (automatic)', 'Notes'];
var DRAW_HEADER_NOTES_ = [
  'Shown in the Sheet with each entry, e.g. "Spring roadshow draw".',
  'For your records only. The website just says "for a chance to win".',
  'First day people can enter. Double-click the cell to pick a date.',
  'Last day to enter. Entries close at midnight Irish time.',
  'Worked out automatically. Only a draw that says "Running now" appears on the website.',
  'Anything useful, e.g. who picked the winner and when.',
];
var IRISH_TIME_ = 'Europe/Dublin';

function drawTabName_(label) {
  return (label ? label + ' - ' : '') + 'Prize draws';
}

function createDrawTab_(ss, name, firstRow) {
  var sheet = ss.insertSheet(name);
  var header = sheet.getRange(1, 1, 1, DRAW_HEADERS_.length);
  header.setValues([DRAW_HEADERS_]).setFontWeight('bold').setBackground('#1c2d40').setFontColor('#ffffff')
    .setWrap(true).setVerticalAlignment('middle');
  DRAW_HEADER_NOTES_.forEach(function (note, i) { sheet.getRange(1, i + 1).setNote(note); });
  sheet.setFrozenRows(1);
  sheet.setRowHeight(1, 42);
  [200, 220, 110, 110, 150, 280].forEach(function (width, i) { sheet.setColumnWidth(i + 1, width); });

  // Date picker and a clear date format on the start and end dates.
  var dates = sheet.getRange('C2:D1000');
  dates.setNumberFormat('dd/mm/yyyy');
  dates.setDataValidation(SpreadsheetApp.newDataValidation().requireDate()
    .setHelpText('Enter a date, e.g. 31/01/2027. Double-click to pick one.').setAllowInvalid(false).build());

  // Status works itself out from the dates.
  sheet.getRange('E2').setFormula(
    '=ARRAYFORMULA(IF(A2:A="", "", IF((C2:C="")+(D2:D="")>0, "Needs dates", ' +
    'IF(TODAY()<C2:C, "Scheduled", IF(TODAY()>D2:D, "Finished", "Running now")))))');
  sheet.getRange('E2:E1000').setFontWeight('bold');
  sheet.getRange('E1:E1000').protect().setDescription('Status is automatic').setWarningOnly(true);

  var status = sheet.getRange('E2:E1000');
  sheet.setConditionalFormatRules([
    ['Running now', '#d9f2e3', '#1e6b3a'],
    ['Scheduled', '#fff4d6', '#8a6100'],
    ['Finished', '#eeeeee', '#666666'],
    ['Needs dates', '#fde2e1', '#a12622'],
  ].map(function (rule) {
    return SpreadsheetApp.newConditionalFormatRule().whenTextEqualTo(rule[0])
      .setBackground(rule[1]).setFontColor(rule[2]).setRanges([status]).build();
  }));

  if (firstRow) {
    sheet.getRange(2, 1, 1, 4).setValues([firstRow.slice(0, 4)]);
    if (firstRow[5]) sheet.getRange(2, 6).setValue(firstRow[5]);
  }
  return sheet;
}

function dateKey_(value, tz) {
  return value instanceof Date ? Utilities.formatDate(value, tz, 'yyyy-MM-dd') : '';
}

// Run once from the editor (safe to run again). Creates the "Anamrina Prize Draw
// Settings" spreadsheet, or reuses it, and makes sure both tabs exist. Older
// "Draw settings" tabs (in either spreadsheet) are converted and removed.
function setupDrawSheet() {
  var props = PropertiesService.getScriptProperties();
  var id = props.getProperty('DRAW_SHEET_ID');
  var drawSs = id ? SpreadsheetApp.openById(id) : SpreadsheetApp.create('Anamrina Prize Draw Settings');
  props.setProperty('DRAW_SHEET_ID', drawSs.getId());
  drawSs.setSpreadsheetTimeZone(IRISH_TIME_);

  var leads = SpreadsheetApp.getActiveSpreadsheet();
  ['', 'TEST'].forEach(function (label) {
    var oldName = (label ? label + ' - ' : '') + 'Draw settings';
    var old = drawSs.getSheetByName(oldName) || leads.getSheetByName(oldName);
    var firstRow = null;
    if (old) {
      var settings = {};
      old.getRange(2, 1, Math.max(old.getLastRow() - 1, 1), 2).getValues().forEach(function (row) {
        settings[String(row[0]).trim().toLowerCase()] = row[1];
      });
      if (settings['draw name']) {
        firstRow = [settings['draw name'], '', new Date(), settings['closes on'] || '', '', 'Moved from the old settings tab.'];
      }
    }
    if (!drawSs.getSheetByName(drawTabName_(label))) createDrawTab_(drawSs, drawTabName_(label), firstRow);
    if (old) old.getParent().deleteSheet(old);
  });

  var blank = drawSs.getSheetByName('Sheet1');
  if (blank && drawSs.getSheets().length > 1 && blank.getLastRow() === 0) drawSs.deleteSheet(blank);
  console.log('Prize draw spreadsheet: ' + drawSs.getUrl());
}

// The draw running today, as { name, opensOn, closesOn } ("yyyy-mm-dd"), or a
// blank name when none is. If several overlap, the one that started last wins.
function readDrawSettings_(label) {
  var none = { name: '', opensOn: '', closesOn: '' };
  var id = PropertiesService.getScriptProperties().getProperty('DRAW_SHEET_ID');
  if (!id) return none; // setupDrawSheet() not run yet: no draw

  var ss = SpreadsheetApp.openById(id);
  var sheet = ss.getSheetByName(drawTabName_(label));
  if (!sheet || sheet.getLastRow() < 2) return none;

  var tz = ss.getSpreadsheetTimeZone();
  var today = Utilities.formatDate(new Date(), IRISH_TIME_, 'yyyy-MM-dd');
  var best = none;
  sheet.getRange(2, 1, sheet.getLastRow() - 1, 4).getValues().forEach(function (row) {
    var name = String(row[0] || '').trim().slice(0, 80);
    var start = dateKey_(row[2], tz);
    var end = dateKey_(row[3], tz);
    if (!name || !start || !end || today < start || today > end) return;
    if (!best.name || start > best.opensOn) best = { name: name, opensOn: start, closesOn: end };
  });
  return best;
}

// Test-site rows ("TEST - Register Interest", "TEST - Contact", "TEST - Spam")
// go to their own spreadsheet once setupTestSheet() has been run. Until then
// they stay in this one, as before.
var TEST_PREFIX_ = /^TEST - /;

function targetSpreadsheet_(form) {
  if (TEST_PREFIX_.test(form)) {
    var id = PropertiesService.getScriptProperties().getProperty('TEST_SHEET_ID');
    if (id) return SpreadsheetApp.openById(id);
  }
  return SpreadsheetApp.getActiveSpreadsheet();
}

// Run once from the editor (safe to run again). Creates the "Anamrina Website
// Submissions (TEST)" spreadsheet, or reuses it, and moves every "TEST - ..."
// tab out of the live leads Sheet into it.
function setupTestSheet() {
  var props = PropertiesService.getScriptProperties();
  var id = props.getProperty('TEST_SHEET_ID');
  var testSs = id ? SpreadsheetApp.openById(id) : SpreadsheetApp.create('Anamrina Website Submissions (TEST)');
  props.setProperty('TEST_SHEET_ID', testSs.getId());
  testSs.setSpreadsheetTimeZone(IRISH_TIME_);

  var leads = SpreadsheetApp.getActiveSpreadsheet();
  leads.getSheets().forEach(function (sheet) {
    var name = sheet.getName();
    if (!TEST_PREFIX_.test(name)) return;
    var existing = testSs.getSheetByName(name);
    if (existing) {
      // Already moved once: add the rows that arrived since, under the same headers.
      if (sheet.getLastRow() > 1) {
        var rows = sheet.getRange(2, 1, sheet.getLastRow() - 1, sheet.getLastColumn()).getValues();
        existing.getRange(existing.getLastRow() + 1, 1, rows.length, rows[0].length).setValues(rows);
      }
    } else {
      sheet.copyTo(testSs).setName(name);
    }
    leads.deleteSheet(sheet);
  });

  var blank = testSs.getSheetByName('Sheet1');
  if (blank && testSs.getSheets().length > 1 && blank.getLastRow() === 0) testSs.deleteSheet(blank);
  console.log('Test spreadsheet: ' + testSs.getUrl());
}

function appendRow_(form, fields) {
  var ss = targetSpreadsheet_(form);
  var sheet = ss.getSheetByName(form) || ss.insertSheet(form);
  var keys = Object.keys(fields);

  var headers = sheet.getLastColumn() > 0
    ? sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0]
    : [];
  if (headers.length === 0) {
    headers = ['Received'];
  }
  keys.forEach(function (key) {
    if (headers.indexOf(key) === -1) headers.push(key);
  });
  sheet.getRange(1, 1, 1, headers.length).setValues([headers]).setFontWeight('bold');
  sheet.setFrozenRows(1);

  var row = headers.map(function (header) {
    if (header === 'Received') return new Date();
    return safeCell_(fields[header]);
  });
  sheet.appendRow(row);
}

// Stops submitted text being run as a spreadsheet formula (e.g. "=HYPERLINK(...)").
function safeCell_(value) {
  if (value === undefined || value === null) return '';
  var text = String(value).slice(0, 5000);
  return /^[=+\-@]/.test(text) ? "'" + text : text;
}

function notify_(list, form, fields, ss) {
  var to = list.split(',').map(function (s) { return s.trim(); }).filter(Boolean).join(',');
  if (!to) return;
  try {
    var lines = Object.keys(fields).map(function (key) {
      return key + ': ' + fields[key];
    });
    MailApp.sendEmail({
      to: to,
      subject: 'New ' + form + ' submission (saved to Google Sheet)',
      body: lines.join('\n') + '\n\nSheet: ' + ss.getUrl(),
    });
  } catch (err) {
    // The row is already saved; a failed alert must not fail the request.
    console.error('notify failed: ' + err);
  }
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
