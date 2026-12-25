import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { contrast } from '../../components/settings/SystemPanels';
import { getSetting } from '../resolver';
import { SETTING_MAP, settingsForPage } from '../registry';
import { SEED_STATE } from '../seed';
import { sessionExpiry } from '../session';
import { createSettingsStore, ValidationError } from '../store';
import { currentConsent, integrationOf, passwordProblem, systemOf } from '../system';

const actor = { name: 'Test Admin', device: 'node' };
const fresh = () => createSettingsStore(SEED_STATE);
const invalid = (e: unknown) => e instanceof ValidationError;

describe('profile and branding', () => {
  it('church name saves straight away and shows in history', () => {
    const store = fresh();
    assert.equal(store.stage('church.name', 'church', 'Grace Fields Chapel', actor), 'saved');
    assert.equal(getSetting(store.get(), 'church.name', 'church').value, 'Grace Fields Chapel');
    assert.equal(store.get().versions[0].changes[0].key, 'church.name');
  });

  it('checks colour contrast', () => {
    assert.ok(contrast('#FFFFFF', '#1B2A4E')! >= 4.5);
    assert.ok(contrast('#FFFFFF', '#A6CE39')! < 4.5);
    assert.equal(contrast('#FFF', '#000000'), null);
  });

  it('logo, colours and terms are church only', () => {
    ['church.logo', 'church.primary', 'terms.visitor', 'lists.marital'].forEach((k) => assert.deepEqual(SETTING_MAP[k].scopes, ['church'], k));
    assert.throws(() => fresh().stage('terms.visitor', 'branch-3', 'Guest', actor), invalid);
  });

  it('custom settings are edited by panels, not rows', () => {
    const rows = settingsForPage('profile').filter((d) => !d.custom).map((d) => d.key);
    assert.deepEqual(rows, ['church.name', 'church.shortName']);
  });
});

describe('integrations', () => {
  it('keeps only the last four characters of a key and logs the change', () => {
    const store = fresh();
    assert.throws(() => store.connectIntegration('mnotify', 'short', actor), invalid);
    store.connectIntegration('mnotify', 'abcd1234efgh5678wxyz', actor);
    const it = integrationOf(store.get(), 'mnotify');
    assert.equal(it.keyHint, 'WXYZ');
    assert.ok(!JSON.stringify(store.get()).includes('abcd1234efgh5678wxyz'));
    assert.match(store.get().audit[0].what, /Mnotify connection/);
  });

  it('disconnecting needs a reason and turns testing into a failure', () => {
    const store = fresh();
    assert.throws(() => store.disconnectIntegration('mnotify', ' ', actor), invalid);
    store.disconnectIntegration('mnotify', 'Changing provider', actor);
    assert.equal(integrationOf(store.get(), 'mnotify').connected, false);
    assert.equal(store.testIntegration('mnotify').ok, false);
  });

  it('later release integrations cannot be connected', () => {
    assert.throws(() => fresh().connectIntegration('payments', 'abcd1234efgh5678wxyz', actor), invalid);
  });
});

describe('security', () => {
  it('password rules follow the settings', () => {
    assert.equal(passwordProblem('short1', 10, true), 'Use at least 10 characters.');
    assert.equal(passwordProblem('longenoughpassword', 10, true), 'Use both letters and numbers.');
    assert.equal(passwordProblem('longenoughpassword', 10, false), null);
    assert.equal(passwordProblem('grace2026fields', 10, true), null);
  });

  it('sessions end when idle or too long', () => {
    const start = 1_000_000;
    assert.equal(sessionExpiry({ start, last: start }, start + 29 * 60_000, 30, 12), null);
    assert.equal(sessionExpiry({ start, last: start }, start + 31 * 60_000, 30, 12), 'idle');
    assert.equal(sessionExpiry({ start, last: start + 11.9 * 3_600_000 }, start + 12 * 3_600_000, 30, 12), 'max');
    assert.equal(sessionExpiry(null, start, 30, 12), null);
  });

  it('session rules are church only and go through review', () => {
    const store = fresh();
    assert.equal(store.stage('security.idleMinutes', 'church', 15, actor), 'drafted');
    assert.throws(() => store.stage('security.idleMinutes', 'branch-2', 15, actor), invalid);
    assert.throws(() => store.stage('security.twoFactor', 'church', 'Everyone', actor), invalid);
  });

  it('signing out a device removes it', () => {
    const store = fresh();
    const n = systemOf(store.get()).devices.length;
    store.signOutDevice('dv1', actor);
    assert.equal(systemOf(store.get()).devices.length, n - 1);
  });
});

describe('privacy', () => {
  it('a new consent text becomes a new version', () => {
    const store = fresh();
    assert.throws(() => store.publishConsent('Too short', 'x', actor), invalid);
    store.publishConsent('We use your phone number for welcome notes, reminders and church news by SMS. Reply STOP to opt out.', 'Add opt out word', actor);
    assert.equal(currentConsent(store.get()).n, 2);
    assert.equal(systemOf(store.get()).consent.length, 2);
  });

  it('refusing a data request needs a note', () => {
    const store = fresh();
    assert.throws(() => store.setDataRequest('dr1', 'Refused', '', actor), invalid);
    store.setDataRequest('dr1', 'Done', 'Copy sent by email', actor);
    assert.equal(systemOf(store.get()).requests.find((r) => r.id === 'dr1')!.status, 'Done');
  });

  it('sensitive views and exports are logged but are not changes', () => {
    const store = fresh();
    const audit = store.get().audit.length;
    store.logSensitiveView('Private prayer request', 'Health request', actor);
    store.logExport('People · Branch 2', 12, actor);
    assert.equal(systemOf(store.get()).views[0].by, 'Test Admin');
    assert.equal(systemOf(store.get()).exports[0].rows, 12);
    assert.equal(store.get().audit.length, audit);
  });
});

describe('configuration file', () => {
  it('round trips and restores as a new version', () => {
    const store = fresh();
    const file = JSON.parse(JSON.stringify(store.exportConfig()));
    store.stage('church.name', 'church', 'Changed Name', actor);
    const v = store.restoreConfig(file, 'Back to the saved file', actor);
    assert.equal(getSetting(store.get(), 'church.name', 'church').value, 'Gracefields Chapel');
    assert.equal(v.kind, 'restore');
    assert.throws(() => store.restoreConfig(file, 'Again', actor), invalid);
  });

  it('refuses files that are not settings files or have bad values', () => {
    const store = fresh();
    assert.throws(() => store.restoreConfig({ hello: 1 }, 'x', actor), invalid);
    const file = JSON.parse(JSON.stringify(store.exportConfig()));
    file.church['followUp.firstContactHours'] = -5;
    assert.throws(() => store.restoreConfig(file, 'x', actor), invalid);
    file.church['followUp.firstContactHours'] = 48;
    assert.throws(() => store.restoreConfig(file, ' ', actor), invalid);
  });
});

describe('history restore and undo', () => {
  it('a slice change can be undone with a reason', () => {
    const store = fresh();
    store.disconnectIntegration('zoom', 'Testing', actor);
    const entry = store.get().audit[0];
    assert.ok(entry.undo);
    assert.throws(() => store.undo(entry.id, '', actor), invalid);
    store.undo(entry.id, 'Put it back', actor);
    assert.equal(integrationOf(store.get(), 'zoom').connected, true);
    assert.match(store.get().audit[0].what, /^Undid:/);
  });

  it('warns when later changes to the same area would also be undone', () => {
    const store = fresh();
    store.disconnectIntegration('zoom', 'One', actor);
    const first = store.get().audit[0];
    store.signOutDevice('dv2', actor);
    assert.equal(store.undoAlsoReverts(first.id).later.length, 1);
  });
});
