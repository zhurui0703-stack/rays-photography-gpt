import React, { useEffect, useRef, useSyncExternalStore } from 'react';
import { getConfirmation, subscribeConfirmation, settleConfirmation } from '../services/confirmation';

export function ConfirmationDialog() {
  const pending = useSyncExternalStore(subscribeConfirmation, getConfirmation);
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (pending && !dialog.current?.open) dialog.current?.showModal();
    if (!pending && dialog.current?.open) dialog.current.close();
  }, [pending]);
  return <dialog ref={dialog} aria-labelledby="ai-consent-title" aria-describedby="ai-consent-description"
    onCancel={event => { event.preventDefault(); settleConfirmation(false); }}
    className="w-[calc(100%-2rem)] max-w-md rounded-2xl border border-skin-border bg-skin-card p-6 text-skin-text shadow-2xl backdrop:bg-black/70">
    <h2 id="ai-consent-title" className="text-xl font-bold mb-3">确认 AI 操作</h2>
    <p id="ai-consent-description" className="whitespace-pre-line text-sm leading-7 text-skin-muted">{pending?.message}</p>
    <div className="mt-6 flex justify-end gap-3">
      <button autoFocus onClick={() => settleConfirmation(false)} className="px-4 py-2 rounded-lg border border-skin-border">取消</button>
      <button onClick={() => settleConfirmation(true)} className="px-4 py-2 rounded-lg bg-orange-600 text-white hover:bg-orange-500">确认继续</button>
    </div>
  </dialog>;
}
