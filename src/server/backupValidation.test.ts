import test from 'node:test';
import assert from 'node:assert/strict';
import { validateDatabaseBackupEnvelope } from './backupValidation';

function validBackup() {
  return {
    format: 'seba-bondhu-charu-backup-v1',
    createdAt: new Date().toISOString(),
    state: {
      users: [{ id: 'usr-1', fullName: 'Creator', phoneNormalized: '01700000000', passwordHash: 'salt:hash', role: 'super_admin' }],
      locations: [{ id: 'loc-1', type: 'division' }],
      categories: [{ id: 'cat-1' }],
      services: [{ id: 'svc-1' }],
      providers: [{ id: 'prv-1', userId: 'usr-1', entityKind: 'shop', categoryIds: [] }],
      bookings: [{ id: 'bk-1' }],
      reviews: [{ id: 'rev-1' }],
      messages: [{ id: 'msg-1' }],
      complaints: [{ id: 'cmp-1' }],
      auditLogs: [{ id: 'aud-1' }],
      notices: [{ id: 'ntc-1' }],
      passwordResetRequests: [{ id: 'pwd-1' }],
      sessions: { active: { userId: 'usr-1' } },
      systemConfig: {
        aiEnabled: true,
        aiDailyBudgetTokens: 100000,
        aiTokensUsedToday: 0,
        contactSharingPolicy: 'after_acceptance',
      },
    },
  };
}

test('accepts a structurally valid current backup export', () => {
  assert.equal(validateDatabaseBackupEnvelope(validBackup()), true);
});

test('rejects an unknown backup format', () => {
  const backup = validBackup();
  backup.format = 'other-format';
  assert.equal(validateDatabaseBackupEnvelope(backup), false);
});

test('rejects missing required collections', () => {
  const backup = validBackup();
  delete (backup.state as Record<string, unknown>).bookings;
  assert.equal(validateDatabaseBackupEnvelope(backup), false);
});

test('rejects duplicate record IDs', () => {
  const backup = validBackup();
  backup.state.users.push({ ...backup.state.users[0] });
  assert.equal(validateDatabaseBackupEnvelope(backup), false);
});

test('rejects a backup that would remove the last Super Admin', () => {
  const backup = validBackup();
  backup.state.users[0].role = 'admin';
  assert.equal(validateDatabaseBackupEnvelope(backup), false);
});

test('rejects invalid AI budget or role permission values', () => {
  const backup = validBackup();
  backup.state.systemConfig.aiDailyBudgetTokens = 10;
  assert.equal(validateDatabaseBackupEnvelope(backup), false);
  const second = validBackup();
  (second.state.systemConfig as Record<string, unknown>).roleModulePermissions = { admin: 'all' };
  assert.equal(validateDatabaseBackupEnvelope(second), false);
});
