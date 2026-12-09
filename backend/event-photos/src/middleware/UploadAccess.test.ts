import test from 'node:test';
import assert from 'node:assert/strict';
import { canManageEvent, isAdminOnly, requireUploadAccess } from './UploadAccess';

test('canManageEvent: admins everywhere, managers only their own event', () => {
  assert.equal(canManageEvent(['system_admin'], 'e1'), true);
  assert.equal(canManageEvent(['events_admin'], 'e1'), true);
  assert.equal(canManageEvent(['event_manager:e1'], 'e1'), true);
  assert.equal(canManageEvent(['event_manager:e2'], 'e1'), false);
  assert.equal(canManageEvent([], 'e1'), false);
  assert.equal(canManageEvent(undefined, 'e1'), false);
});

test('isAdminOnly only for an explicit true', () => {
  assert.equal(isAdminOnly({ config: { adminOnlyUploads: true } }), true);
  assert.equal(isAdminOnly({ config: { adminOnlyUploads: 'true' } }), false);
  assert.equal(isAdminOnly({ config: {} }), false);
  assert.equal(isAdminOnly(null), false);
});

const run = async (event: any, session: any) => {
  const out: { status?: number; body?: any; nexted?: boolean } = {};
  const res: any = {
    status(s: number) {
      out.status = s;
      return this;
    },
    json(b: any) {
      out.body = b;
    },
  };
  await requireUploadAccess(async () => event)(
    { params: { eventId: 'e1' }, session } as any,
    res,
    (() => {
      out.nexted = true;
    }) as any
  );
  return out;
};
const sessionWith = (roles: string[]) => ({ getClaimValue: async () => roles });

test('open event lets anonymous users through', async () => {
  assert.equal((await run({ config: {} }, undefined)).nexted, true);
});
test('missing event is 404', async () => {
  assert.equal((await run(null, undefined)).status, 404);
});
test('admin-only: anonymous gets 401', async () => {
  const r = await run({ config: { adminOnlyUploads: true } }, undefined);
  assert.equal(r.status, 401);
  assert.equal(r.nexted, undefined);
});
test('admin-only: signed-in non-admin gets 403', async () => {
  assert.equal((await run({ config: { adminOnlyUploads: true } }, sessionWith([]))).status, 403);
  assert.equal(
    (await run({ config: { adminOnlyUploads: true } }, sessionWith(['event_manager:other'])))
      .status,
    403
  );
});
test('admin-only: event admin is allowed', async () => {
  const r = await run({ config: { adminOnlyUploads: true } }, sessionWith(['event_manager:e1']));
  assert.equal(r.nexted, true);
});
