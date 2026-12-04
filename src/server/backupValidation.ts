import type { DatabaseState } from './store';

const isRecord = (value: unknown): value is Record<string, unknown> =>
  Boolean(value) && typeof value === 'object' && !Array.isArray(value);

const hasUniqueIds = (value: unknown): value is Array<Record<string, unknown>> => {
  if (!Array.isArray(value)) return false;
  const ids = new Set<string>();
  for (const item of value) {
    if (!isRecord(item) || typeof item.id !== 'string' || !item.id.trim() || ids.has(item.id)) return false;
    ids.add(item.id);
  }
  return true;
};

/**
 * Validate the exported envelope before any persistent state is replaced.
 * This is deliberately stricter than the basic runtime loader: a restore file
 * is untrusted input even when it was selected by a Super Admin.
 */
export function validateDatabaseBackupEnvelope(
  value: unknown,
): value is { format: 'seba-bondhu-charu-backup-v1'; createdAt: string; state: DatabaseState } {
  if (!isRecord(value) || value.format !== 'seba-bondhu-charu-backup-v1' ||
      typeof value.createdAt !== 'string' || !Number.isFinite(Date.parse(value.createdAt)) ||
      !isRecord(value.state)) return false;

  const state = value.state;
  const collections = [
    'users', 'locations', 'categories', 'services', 'providers', 'bookings',
    'reviews', 'messages', 'complaints', 'auditLogs', 'notices', 'passwordResetRequests',
  ] as const;
  if (!collections.every((key) => hasUniqueIds(state[key]))) return false;
  if (!isRecord(state.sessions) || !isRecord(state.systemConfig)) return false;

  const validRoles = new Set(['customer', 'provider', 'shop_owner', 'admin', 'super_admin']);
  const users = state.users as Array<Record<string, unknown>>;
  if (!users.every((user) =>
    typeof user.fullName === 'string' && typeof user.phoneNormalized === 'string' &&
    typeof user.passwordHash === 'string' && validRoles.has(String(user.role)))) return false;
  if (!users.some((user) => user.role === 'super_admin')) return false;

  const locations = state.locations as Array<Record<string, unknown>>;
  const validLocationTypes = new Set([
    'division', 'district', 'upazila', 'police_station', 'union',
    'municipality', 'city_corporation', 'ward', 'village', 'post_office',
  ]);
  if (!locations.every((location) => validLocationTypes.has(String(location.type)))) return false;

  const providers = state.providers as Array<Record<string, unknown>>;
  if (!providers.every((provider) =>
    typeof provider.userId === 'string' &&
    (provider.entityKind === 'worker' || provider.entityKind === 'shop') &&
    Array.isArray(provider.categoryIds))) return false;

  const config = state.systemConfig;
  if (typeof config.aiEnabled !== 'boolean' ||
      typeof config.aiDailyBudgetTokens !== 'number' || !Number.isInteger(config.aiDailyBudgetTokens) ||
      config.aiDailyBudgetTokens < 1000 || config.aiDailyBudgetTokens > 5000000 ||
      typeof config.aiTokensUsedToday !== 'number' || !Number.isFinite(config.aiTokensUsedToday) ||
      !['after_acceptance', 'always_masked', 'public_provider'].includes(String(config.contactSharingPolicy))) return false;

  if (config.moduleEnabled !== undefined &&
      (!isRecord(config.moduleEnabled) || !Object.values(config.moduleEnabled).every((flag) => typeof flag === 'boolean'))) return false;
  if (config.roleModulePermissions !== undefined &&
      (!isRecord(config.roleModulePermissions) ||
       !Object.values(config.roleModulePermissions).every((modules) =>
         Array.isArray(modules) && modules.every((moduleId) => typeof moduleId === 'string')))) return false;
  if (config.aiTrainingEntries !== undefined && !Array.isArray(config.aiTrainingEntries)) return false;

  return true;
}
