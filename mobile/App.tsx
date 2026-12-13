import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  ScrollView,
  Pressable,
  StatusBar,
  I18nManager,
} from "react-native";

// Arabic-first UI: allow RTL layout; screens also use explicit row-reverse.
I18nManager.allowRTL(true);
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { C, s, applyTheme, themeMode } from "./src/theme";
import { readStoredJson } from "./src/services/storage";
import WorkbookCalculators from "./src/screens/WorkbookCalculators";
import Invoices from "./src/screens/Invoices";
import MoreFeatures from "./src/screens/MoreFeatures";
import { Home, Prices } from "./src/screens/Home";
import FairPriceCalculator from "./src/screens/FairPriceCalculator";
import Wallet from "./src/screens/Wallet";
import RingSizes from "./src/screens/RingSizes";
import { useLivePrices } from "./src/hooks/useLivePrices";
import type { Tab } from "./src/navigation";
import { runAutoBackup } from "./src/services/autoBackup";

const tabs: {
  id: Tab;
  label: string;
  icon: React.ComponentProps<typeof Ionicons>["name"];
}[] = [
  { id: "home", label: "الرئيسية", icon: "home-outline" },
  { id: "prices", label: "الأسعار", icon: "trending-up-outline" },
  { id: "calculator", label: "الحاسبة", icon: "calculator-outline" },
  { id: "wallet", label: "محفظتي", icon: "wallet-outline" },
  { id: "more", label: "المزيد", icon: "grid-outline" },
];
export default function App() {
  const [tab, setTab] = useState<Tab>("home");
  const [, setThemeTick] = useState(0);
  useEffect(() => {
    void readStoredJson("theme-mode").then((mode) => {
      if (mode === "dark" || mode === "light") {
        applyTheme(mode);
        setThemeTick((v) => v + 1);
      }
    });
  }, []);
  const prices = useLivePrices();
  useEffect(() => {
    void runAutoBackup().catch(() => undefined);
  }, []);
  return (
    <SafeAreaProvider>
      <SafeAreaView edges={["top", "bottom"]} style={s.safe}>
        <StatusBar
          barStyle={themeMode === "dark" ? "light-content" : "dark-content"}
          backgroundColor={C.bg}
        />
        <View style={{ flex: 1 }}>
          <ScrollView contentContainerStyle={s.content}>
            {tab === "home" ? (
              <Home go={setTab} prices={prices} />
            ) : tab === "prices" ? (
              <Prices prices={prices} />
            ) : tab === "calculator" ? (
              <WorkbookCalculators prices={prices} />
            ) : tab === "wallet" ? (
              <Wallet prices={prices} />
            ) : tab === "ring" ? (
              <RingSizes />
            ) : tab === "invoices" ? (
              <Invoices />
            ) : tab === "fair" ? (
              <FairPriceCalculator prices={prices} />
            ) : (
              <MoreFeatures prices={prices} go={setTab} />
            )}
            <Text style={s.footer}>حاسبة الذهب · 1.3.0 · نسخة تطويرية</Text>
          </ScrollView>
          <View style={s.nav}>
            {tabs.map((t) => (
              <Pressable
                key={t.id}
                onPress={() => setTab(t.id)}
                style={s.navItem}
                accessibilityRole="tab"
                accessibilityLabel={t.label}
                accessibilityState={{ selected: tab === t.id }}
              >
                <Ionicons
                  name={t.icon}
                  size={21}
                  color={tab === t.id ? C.gold : C.muted}
                />
                <Text
                  style={{
                    fontSize: 10,
                    color: tab === t.id ? C.gold : C.muted,
                  }}
                >
                  {t.label}
                </Text>
                {tab === t.id && <View style={s.dot} />}
              </Pressable>
            ))}
          </View>
        </View>
      </SafeAreaView>
    </SafeAreaProvider>
  );
}
