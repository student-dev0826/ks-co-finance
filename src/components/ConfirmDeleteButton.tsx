'use client';

import { useState } from 'react';
import { Trash2 } from 'lucide-react';

interface ConfirmDeleteButtonProps {
  onConfirm: () => Promise<void> | void;
  label?: string;
}

export function ConfirmDeleteButton({
  onConfirm,
  label = 'Delete entry',
}: ConfirmDeleteButtonProps) {
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);

  if (confirming) {
    return (
      <div className="inline-flex items-center gap-1.5">
        <button
          type="button"
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            try {
              await onConfirm();
            } finally {
              setBusy(false);
              setConfirming(false);
            }
          }}
          className="text-xs font-semibold px-2.5 py-1 rounded bg-[#DC2626] text-white hover:bg-[#B91C1C]"
        >
          {busy ? '...' : 'Delete'}
        </button>
        <button
          type="button"
          onClick={() => setConfirming(false)}
          className="text-xs font-medium px-2 py-1 rounded border border-[#CFD8E3] text-[#5B687C] hover:text-[#13294B]"
        >
          Cancel
        </button>
      </div>
    );
  }

  return (
    <button
      type="button"
      onClick={() => setConfirming(true)}
      aria-label={label}
      className="p-2 text-[#8C98A9] hover:text-[#DC2626] hover:bg-[#FEF2F2] rounded-lg transition-colors"
    >
      <Trash2 className="w-4 h-4" />
    </button>
  );
}
