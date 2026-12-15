import assert from "node:assert/strict";
import {
  parseBackup,
  parseReminders,
  parseSettings,
  parseWalletDetailed,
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

// Corrupt wallet entries are dropped, never valued at zero.
assert.equal(
  parseWalletItems([
    { id: "a", metal: "gold", grade: 14, weight: 5 },
    { id: "b", metal: "gold", grade: 21, weight: 0 },
    { id: "c", metal: "silver", grade: 800, weight: 5 },
    { id: "d", metal: "silver", grade: 925, weight: 5 },
  ]).length,
  1,
);
// A backup with corrupt pieces or missing sections is rejected whole.
assert.throws(() =>
  parseBackup(
    JSON.stringify({
      app: "gold-calculator",
      version: 1,
      wallet: [{ id: "a", metal: "gold", grade: 14, weight: 5 }],
      invoices: [],
      reminders: [],
      settings: {},
    }),
  ),
);
assert.throws(() =>
  parseBackup(
    JSON.stringify({ app: "gold-calculator", version: 1, wallet: [] }),
  ),
);

// Invalid entries are reported with reasons and raw data, never silently dropped.
const detailed = parseWalletDetailed([
  { id: "ok", metal: "gold", grade: 21, weight: 5 },
  { id: "bad-grade", metal: "gold", grade: 14, weight: 5 },
  { id: "bad-weight", metal: "silver", grade: 925, weight: 0 },
  { id: "bad-metal", metal: "platinum", grade: 21, weight: 5 },
  "corrupt",
]);
assert.equal(detailed.items.length, 1);
assert.equal(detailed.invalid.length, 4);
assert.equal(detailed.corrupted, false);
assert.ok(detailed.invalid.every((entry) => entry.reason.length > 0));
assert.deepEqual((detailed.invalid[0].raw as { id: string }).id, "bad-grade");
assert.equal(parseWalletDetailed(null).invalid.length, 0);
assert.equal(parseWalletDetailed("nope").corrupted, true);
assert.equal(parseWalletDetailed({}).invalid.length, 1);

console.log("Storage validation and backup tests passed");
