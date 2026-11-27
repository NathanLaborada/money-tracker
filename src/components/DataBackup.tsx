import { useRef, type ChangeEvent } from 'react';
import type { AppData, NoticeKind } from '../types';
import { todayISO } from '../utils/dateUtils';
import { countRecords, emptyData, exportBackup, parseBackup } from '../utils/storage';

interface Props {
  data: AppData;
  onReplace: (data: AppData) => void;
  notify: (kind: NoticeKind, text: string) => void;
  note?: string;
  /** Replaces the browser download (the phone app opens the share sheet instead). */
  onExport?: (data: AppData) => Promise<void>;
}

/** Export / import / reset. Everything happens on the device; no data is sent anywhere. */
export default function DataBackup({ data, onReplace, notify, note = 'Saved only in this browser on this laptop.', onExport }: Props) {
  const fileInput = useRef<HTMLInputElement>(null);
  const current = countRecords(data);

  async function exportFile() {
    if (onExport) {
      try {
        await onExport(data);
      } catch {
        notify('error', 'The backup was not saved or shared.');
        return;
      }
    } else {
      const url = URL.createObjectURL(new Blob([exportBackup(data)], { type: 'application/json' }));
      const a = document.createElement('a');
      a.href = url;
      a.download = `money-tracker-backup-${todayISO()}.json`;
      a.click();
      URL.revokeObjectURL(url);
    }
    notify('success', `Exported ${current} record(s).`);
  }

  async function importFile(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = ''; // allow choosing the same file again
    if (!file) return;
    const result = parseBackup(await file.text());
    if (typeof result === 'string') {
      notify('error', `Import failed: ${result}`);
      return;
    }
    const incoming = countRecords(result.data);
    const skippedNote = result.skipped ? `\n\n${result.skipped} invalid record(s) in the file will be skipped.` : '';
    const message = current
      ? `Replace your current ${current} record(s) with ${incoming} record(s) from “${file.name}”?\n\nYour current data will be overwritten. Export it first if you want to keep a copy.${skippedNote}`
      : `Import ${incoming} record(s) from “${file.name}”?${skippedNote}`;
    if (!window.confirm(message)) return;
    onReplace(result.data);
    notify('success', `Imported ${incoming} record(s).`);
  }

  function reset() {
    if (!current) {
      notify('success', 'There is no data to reset.');
      return;
    }
    const answer = window.prompt(
      `This permanently deletes all ${current} record(s): allowances, expenses, investments and subscriptions.\n\nExport a backup first if you might need them.\n\nType RESET to confirm.`,
    );
    if (answer?.trim().toUpperCase() !== 'RESET') {
      if (answer !== null) notify('error', 'Reset cancelled. You must type RESET to confirm.');
      return;
    }
    onReplace(emptyData());
    notify('success', 'All data has been reset.');
  }

  return (
    <div className="backup">
      <p className="backup-title">Your data</p>
      <p className="backup-note">{note}</p>
      <button type="button" className="btn btn-sidebar" onClick={exportFile}>
        Export backup
      </button>
      <button type="button" className="btn btn-sidebar" onClick={() => fileInput.current?.click()}>
        Import backup
      </button>
      {/* No `accept` filter: Android often tags .json as octet-stream and greys the backup out. parseBackup rejects bad files. */}
      <input ref={fileInput} type="file" hidden onChange={importFile} aria-label="Backup file to import" />
      <button type="button" className="btn btn-sidebar danger" onClick={reset}>
        Reset all data
      </button>
    </div>
  );
}
