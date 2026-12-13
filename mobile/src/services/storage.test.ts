import assert from "node:assert/strict";
import {
  parseBackup,
  parseReminders,
  parseSettings,
  parseWalletItems,
} from "./storage";

const wallet = parseWalletItems([
  {
    id: "1",
    name: "خاتم",
    metal: "gold",
    grade: "21",
    weight: "5",
    buyPrice: 2000,
    kind: "jewelry",
    source: "purchase",
    zakatEnabled: true,
  },
  { id: "", weight: 3 },
  "corrupt",
  null,
]);
assert.equal(wallet.length, 1);
assert.equal(wallet[0].grade, 21);
assert.equal(wallet[0].weight, 5);
assert.deepEqual(parseWalletItems("nope"), []);

assert.equal(
  parseReminders([
    { id: "r", title: "زكاة", date: "2027-01-01" },
    { id: "x", date: "bad" },
  ]).length,
  1,
);
assert.equal(
  parseSettings({ nisab: "gold", notifications: false }).nisab,
  "gold",
);
assert.equal(parseSettings(null).currency, "SAR");

const backup = parseBackup(
  JSON.stringify({
    app: "gold-calculator",
    version: 1,
    exportedAt: "2026-12-13T00:00:00Z",
    wallet,
    invoices: [],
    reminders: [],
    settings: { nisab: "silver" },
  }),
);
assert.equal(backup.wallet.length, 1);
assert.throws(() => parseBackup('{"app":"other","version":1}'));
assert.throws(() => parseBackup("not json"));

console.log("Storage validation and backup tests passed");
