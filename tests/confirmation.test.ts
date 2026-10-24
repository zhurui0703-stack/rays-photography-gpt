import test from 'node:test';
import assert from 'node:assert/strict';
import { confirmInPage, getConfirmation, settleConfirmation } from '../services/confirmation.ts';

test('AI consent cancels safely and duplicate clicks cannot authorize a second request', async () => {
  const first = confirmInPage('Send photo?');
  assert.equal(getConfirmation()?.message, 'Send photo?');
  assert.equal(await confirmInPage('Duplicate'), false);
  settleConfirmation(false);
  assert.equal(await first, false);
  assert.equal(getConfirmation(), null);
  const retry = confirmInPage('Try again?');
  settleConfirmation(true);
  assert.equal(await retry, true);
  assert.equal(getConfirmation(), null);
});
