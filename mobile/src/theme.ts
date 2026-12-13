import { StyleSheet } from "react-native";

export type ThemeMode = "light" | "dark";
export const PALETTES: Record<ThemeMode, Record<string, string>> = {
  light: {
    bg: "#FAF5EA",
    panel: "#FFFFFF",
    panel2: "#F3EAD3",
    line: "#E4D6B4",
    gold: "#A87E2A",
    text: "#2B2416",
    muted: "#7A6F57",
    red: "#C0392B",
    green: "#1E7A4C",
    yellow: "#B8860B",
  },
  dark: {
    bg: "#04150F",
    panel: "#0A2A1E",
    panel2: "#0F3A29",
    line: "#1E4A37",
    gold: "#E3C078",
    text: "#F7F1DF",
    muted: "#A8BCA9",
    red: "#E58B83",
    green: "#7FD1A4",
    yellow: "#E7C66F",
  },
};
export let themeMode: ThemeMode = "light";
export const C = { ...PALETTES.light };
export function applyTheme(mode: ThemeMode) {
  themeMode = mode;
  Object.assign(C, PALETTES[mode]);
}
/** StyleSheet that rebuilds when the theme changes. */
export function themedStyles<T extends Record<string, object>>(
  factory: () => T,
): T {
  let cachedMode: ThemeMode | null = null;
  let cached: T | null = null;
  return new Proxy({} as T, {
    get(_target, key) {
      if (!cached || cachedMode !== themeMode) {
        cached = factory();
        cachedMode = themeMode;
      }
      return cached[key as keyof T];
    },
  });
}

export const money = (n: number) =>
  n.toLocaleString("en-US", { maximumFractionDigits: 2 });

export const s = themedStyles(() =>
  StyleSheet.create({
    safe: { flex: 1, backgroundColor: C.bg },
    content: { padding: 10, paddingBottom: 12 },
    header: {
      flexDirection: "row-reverse",
      justifyContent: "space-between",
      alignItems: "center",
      marginBottom: 11,
    },
    eyebrow: { color: C.gold, fontSize: 10, textAlign: "right" },
    h1: {
      color: C.text,
      fontSize: 25,
      fontWeight: "800",
      textAlign: "right",
      marginTop: 4,
    },
    muted: { color: C.muted, fontSize: 11, textAlign: "right", marginTop: 4 },
    mark: {
      width: 44,
      height: 44,
      borderRadius: 14,
      backgroundColor: C.panel2,
      alignItems: "center",
      justifyContent: "center",
    },
    card: {
      backgroundColor: C.panel,
      borderColor: C.line,
      borderWidth: 1,
      borderRadius: 16,
      padding: 10,
      marginBottom: 8,
      elevation: 3,
      shadowColor: "#000000",
      shadowOpacity: 0.25,
      shadowRadius: 6,
      shadowOffset: { width: 0, height: 2 },
    },
    hero: { backgroundColor: C.panel2, borderColor: C.gold, borderWidth: 1 },
    total: {
      fontSize: 30,
      fontWeight: "800",
      color: C.text,
      textAlign: "right",
      marginVertical: 5,
    },
    gold: { color: C.gold, fontWeight: "700" },
    row: {
      flexDirection: "row-reverse",
      justifyContent: "space-between",
      borderTopWidth: 1,
      borderColor: C.line,
      paddingTop: 7,
      marginTop: 9,
    },
    section: {
      color: C.text,
      fontSize: 15,
      fontWeight: "700",
      textAlign: "right",
      marginTop: 5,
      marginBottom: 6,
    },
    priceRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      paddingVertical: 6,
      gap: 6,
    },
    karat: { backgroundColor: C.panel2, borderRadius: 11, padding: 6 },
    white: { color: C.text, fontSize: 12, textAlign: "right" },
    price: { color: C.text, fontSize: 16, fontWeight: "800" },
    line: { height: 1, backgroundColor: C.line },
    note: {
      color: C.muted,
      fontSize: 10,
      textAlign: "right",
      lineHeight: 17,
      marginTop: 5,
    },
    grid: { flexDirection: "row-reverse", flexWrap: "wrap", gap: 5 },
    tile: {
      width: "48%",
      minHeight: 65,
      backgroundColor: C.panel,
      borderRadius: 14,
      borderWidth: 1,
      borderColor: C.line,
      padding: 7,
      alignItems: "flex-end",
      justifyContent: "space-around",
    },
    chips: {
      flexDirection: "row-reverse",
      flexWrap: "wrap",
      gap: 4,
      marginTop: 6,
    },
    chip: {
      padding: 6,
      borderRadius: 10,
      backgroundColor: C.panel2,
      borderWidth: 1,
      borderColor: C.line,
    },
    active: { borderColor: C.gold, backgroundColor: C.panel2 },
    label: {
      color: C.muted,
      textAlign: "right",
      fontSize: 11,
      marginTop: 8,
      marginBottom: 6,
    },
    input: {
      backgroundColor: C.bg,
      borderColor: C.line,
      borderWidth: 1,
      borderRadius: 11,
      color: C.text,
      textAlign: "right",
      textAlignVertical: "center",
      includeFontPadding: false,
      fontSize: 15,
      lineHeight: 22,
      height: 46,
      paddingHorizontal: 7,
      paddingVertical: 6,
    },
    field: { marginTop: 6 },
    hint: {
      color: C.muted,
      fontSize: 10,
      textAlign: "right",
      lineHeight: 17,
      marginTop: 6,
    },
    button: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "center",
      gap: 5,
      backgroundColor: C.gold,
      borderRadius: 14,
      padding: 8,
      marginTop: 6,
      minHeight: 46,
    },
    buttonSecondary: {
      backgroundColor: C.panel2,
      borderWidth: 1,
      borderColor: C.line,
    },
    buttonText: {
      color: C.bg,
      fontSize: 12,
      fontWeight: "800",
      textAlign: "center",
    },
    choices: { flexDirection: "row-reverse", flexWrap: "wrap", gap: 4 },
    choice: {
      paddingHorizontal: 7,
      paddingVertical: 6,
      borderRadius: 10,
      backgroundColor: C.panel2,
      borderWidth: 1,
      borderColor: C.line,
    },
    choiceActive: { borderColor: C.gold, backgroundColor: C.panel2 },
    menu: {
      flexDirection: "row-reverse",
      justifyContent: "space-between",
      paddingVertical: 9,
      borderBottomWidth: 1,
      borderColor: C.line,
    },
    addButton: {
      backgroundColor: C.gold,
      borderRadius: 14,
      padding: 9,
      marginBottom: 9,
      flexDirection: "row",
      justifyContent: "center",
      alignItems: "center",
      gap: 5,
    },
    addButtonText: { color: C.bg, fontWeight: "800" },
    formActions: { flexDirection: "row-reverse", gap: 5, marginTop: 9 },
    secondaryButton: {
      flex: 1,
      borderWidth: 1,
      borderColor: C.line,
      borderRadius: 11,
      padding: 7,
      alignItems: "center",
    },
    primaryButton: {
      flex: 1,
      backgroundColor: C.gold,
      borderRadius: 11,
      padding: 7,
      alignItems: "center",
    },
    primaryButtonText: { color: C.bg, fontWeight: "800" },
    nav: {
      height: 65,
      backgroundColor: C.panel,
      borderTopWidth: 1,
      borderColor: C.line,
      flexDirection: "row-reverse",
      justifyContent: "space-around",
      alignItems: "center",
    },
    navItem: {
      flex: 1,
      alignItems: "center",
      justifyContent: "center",
      gap: 3,
    },
    dot: { width: 4, height: 4, borderRadius: 3, backgroundColor: C.gold },
    resultRow: {
      flexDirection: "row-reverse",
      justifyContent: "space-between",
      alignItems: "center",
      paddingVertical: 5,
    },
    resultValue: { color: C.gold, fontSize: 13, fontWeight: "700" },
    footer: {
      color: "#65736A",
      fontSize: 9,
      textAlign: "center",
      marginVertical: 5,
    },
  }),
);
