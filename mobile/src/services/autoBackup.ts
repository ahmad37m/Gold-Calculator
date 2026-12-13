import { Directory, File, Paths } from "expo-file-system";
import {
  createBackup,
  readStoredJson,
  restoreBackup,
  writeStoredJson,
} from "./storage";

const ENABLED_KEY = "auto-backup-enabled";
const LAST_KEY = "auto-backup-last";

const backupDir = () => new Directory(Paths.document, "backups");

export async function autoBackupEnabled(): Promise<boolean> {
  return (await readStoredJson(ENABLED_KEY)) !== false;
}

export async function setAutoBackupEnabled(enabled: boolean) {
  await writeStoredJson(ENABLED_KEY, enabled);
}

export async function lastAutoBackup(): Promise<string> {
  const value = await readStoredJson(LAST_KEY);
  return typeof value === "string" ? value : "";
}

/** Writes a dated local backup file, keeping the newest 7. */
export async function runAutoBackup(force = false): Promise<string | null> {
  if (!force && !(await autoBackupEnabled())) return null;
  const today = new Date().toISOString().slice(0, 10);
  const last = await lastAutoBackup();
  if (!force && last.slice(0, 10) === today) return last;
  const dir = backupDir();
  if (!dir.exists) dir.create({ intermediates: true });
  const file = new File(dir, "gold-calculator-backup-" + today + ".json");
  file.write(await createBackup());
  const files = dir
    .list()
    .filter((entry): entry is File => entry instanceof File)
    .sort((a, b) => b.name.localeCompare(a.name));
  files.slice(7).forEach((old) => old.delete());
  const now = new Date().toISOString();
  await writeStoredJson(LAST_KEY, now);
  return now;
}

export async function restoreLatestAutoBackup(): Promise<boolean> {
  const dir = backupDir();
  if (!dir.exists) return false;
  const files = dir
    .list()
    .filter((entry): entry is File => entry instanceof File)
    .sort((a, b) => b.name.localeCompare(a.name));
  if (!files.length) return false;
  await restoreBackup(await files[0].text());
  return true;
}
