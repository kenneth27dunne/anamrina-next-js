/**
 * Google Apps Script web app that receives website form submissions and saves
 * them to this spreadsheet. Setup: docs/register-interest-setup.md
 *
 * Script properties (Project Settings > Script properties):
 *   SECRET         Same value as SHEET_WEBHOOK_SECRET on the website. Run setup()
 *                  once to generate it.
 *   DRAW_SHEET_ID  The separate prize draw settings spreadsheet. Run
 *                  setupDrawSheet() once to create it.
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

    notify_(String(payload.notify || ''), form, fields);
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

// Prize draw settings live in their own spreadsheet, "Anamrina Prize Draw
// Settings", kept apart from the leads. Its ID is the DRAW_SHEET_ID script
// property, set by setupDrawSheet(). Each site reads its own tab ("Draw
// settings", or "TEST - Draw settings" for the test site).
// A blank Draw name means no draw is running. The prize is deliberately not
// a setting: the site never names it, so it can change at the last minute.
var DRAW_SETTINGS_ = [
  ['Draw name', 'Roadshow prize draw', 'Saved with each entry. Clear it to stop the draw.'],
  ['Closes on', new Date(2027, 0, 31), 'Last day to enter. Entries close at midnight Irish time.'],
];

function drawTabName_(label) {
  return (label ? label + ' - ' : '') + 'Draw settings';
}

function createDrawTab_(ss, name) {
  var sheet = ss.insertSheet(name);
  sheet.getRange(1, 1, 1, 3).setValues([['Setting', 'Value', 'Help']]).setFontWeight('bold');
  sheet.getRange(2, 1, DRAW_SETTINGS_.length, 3).setValues(DRAW_SETTINGS_);
  sheet.getRange(3, 2).setNumberFormat('dd/mm/yyyy');
  sheet.setFrozenRows(1);
  sheet.autoResizeColumns(1, 3);
  return sheet;
}

function readSettingsTab_(sheet) {
  var values = sheet.getRange(2, 1, Math.max(sheet.getLastRow() - 1, 1), 2).getValues();
  var settings = {};
  values.forEach(function (row) {
    settings[String(row[0]).trim().toLowerCase()] = row[1];
  });
  return settings;
}

// Run once from the editor. Creates the "Anamrina Prize Draw Settings"
// spreadsheet (or reuses it), moves any draw settings tabs out of the leads
// spreadsheet into it, and logs its link.
function setupDrawSheet() {
  var props = PropertiesService.getScriptProperties();
  var id = props.getProperty('DRAW_SHEET_ID');
  var drawSs = id ? SpreadsheetApp.openById(id) : SpreadsheetApp.create('Anamrina Prize Draw Settings');
  props.setProperty('DRAW_SHEET_ID', drawSs.getId());

  var leads = SpreadsheetApp.getActiveSpreadsheet();
  ['', 'TEST'].forEach(function (label) {
    var name = drawTabName_(label);
    var tab = drawSs.getSheetByName(name) || createDrawTab_(drawSs, name);
    var old = leads.getSheetByName(name);
    if (old) {
      var oldSettings = readSettingsTab_(old);
      if (oldSettings['draw name'] !== undefined) tab.getRange(2, 2).setValue(oldSettings['draw name']);
      if (oldSettings['closes on'] !== undefined) tab.getRange(3, 2).setValue(oldSettings['closes on']);
      leads.deleteSheet(old);
    }
  });

  var blank = drawSs.getSheetByName('Sheet1');
  if (blank && drawSs.getSheets().length > 1 && blank.getLastRow() === 0) drawSs.deleteSheet(blank);
  console.log('Draw settings spreadsheet: ' + drawSs.getUrl());
}

function readDrawSettings_(label) {
  var id = PropertiesService.getScriptProperties().getProperty('DRAW_SHEET_ID');
  if (!id) return { name: '', closesOn: '' }; // setupDrawSheet() not run yet: no draw

  var ss = SpreadsheetApp.openById(id);
  var name = drawTabName_(label);
  var settings = readSettingsTab_(ss.getSheetByName(name) || createDrawTab_(ss, name));

  var closes = settings['closes on'];
  return {
    name: String(settings['draw name'] || '').trim().slice(0, 80),
    closesOn: closes instanceof Date
      ? Utilities.formatDate(closes, ss.getSpreadsheetTimeZone(), 'yyyy-MM-dd')
      : String(closes || '').trim().slice(0, 10),
  };
}

function appendRow_(form, fields) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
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

function notify_(list, form, fields) {
  var to = list.split(',').map(function (s) { return s.trim(); }).filter(Boolean).join(',');
  if (!to) return;
  try {
    var lines = Object.keys(fields).map(function (key) {
      return key + ': ' + fields[key];
    });
    MailApp.sendEmail({
      to: to,
      subject: 'New ' + form + ' submission (saved to Google Sheet)',
      body: lines.join('\n') + '\n\nSheet: ' + SpreadsheetApp.getActiveSpreadsheet().getUrl(),
    });
  } catch (err) {
    // The row is already saved; a failed alert must not fail the request.
    console.error('notify failed: ' + err);
  }
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
