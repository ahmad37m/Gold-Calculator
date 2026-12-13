import React from "react";
import { View, Text, Pressable, TextInput } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import type { Metal } from "../domain/gold";
import { C, s, money } from "../theme";

export function Header({ title, sub }: { title: string; sub: string }) {
  const now = new Date();
  const hijri = new Intl.DateTimeFormat("ar-SA-u-ca-islamic-nu-latn", {
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(now);
  const gregorian = new Intl.DateTimeFormat("ar-EG-u-nu-latn", {
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(now);
  return (
    <View style={s.header}>
      <View>
        <Text style={s.eyebrow}>
          {hijri} الموافق {gregorian}
        </Text>
        <Text style={s.eyebrow}>حَاسِبَةُ الذَّهَب</Text>
        <Text style={s.h1}>{title}</Text>
        <Text style={s.muted}>{sub}</Text>
      </View>
      <View style={s.mark}>
        <Ionicons name="diamond-outline" size={24} color={C.gold} />
      </View>
    </View>
  );
}
export function Card({
  children,
  style,
}: {
  children: React.ReactNode;
  style?: React.ComponentProps<typeof View>["style"];
}) {
  return <View style={[s.card, style]}>{children}</View>;
}
export function Section({ children }: { children: string }) {
  return <Text style={s.section}>{children}</Text>;
}
export function Price({
  label,
  value,
  metal = "gold",
}: {
  label: string;
  value: number | null;
  metal?: Metal;
}) {
  return (
    <View style={s.priceRow}>
      <View style={s.karat}>
        <Text style={s.gold}>{label}</Text>
      </View>
      <View style={{ flex: 1 }}>
        <Text style={s.white}>
          {metal === "gold" ? "ذهب" : "فضة"} عيار {label}
        </Text>
        <Text style={s.muted}>ريال سعودي / جرام</Text>
      </View>
      <Text style={s.price}>{value === null ? "—" : money(value)}</Text>
    </View>
  );
}

const exampleFor = (label: string): string =>
  /وزن/.test(label)
    ? "مثال: 10.5"
    : /عيار/.test(label)
      ? "مثال: 21"
      : /مصنعية|أجور/.test(label)
        ? "مثال: 150"
        : /ضريبة/.test(label)
          ? "مثال: 22.5"
          : /سعر|مبلغ|إجمالي|تكلفة|قيمة|ميزانية/.test(label)
            ? "مثال: 1500"
            : /اسم القطعة/.test(label)
              ? "مثال: خاتم ذهب"
              : /متجر|بائع/.test(label)
                ? "مثال: ديوان الذهب"
                : /تاريخ/.test(label)
                  ? "مثال: 2026-01-19"
                  : /رقم الفاتورة/.test(label)
                    ? "مثال: 19855"
                    : /عدد|كمية/.test(label)
                      ? "مثال: 2"
                      : /نسبة|خصم/.test(label)
                        ? "مثال: 5"
                        : "مثال: 0";

export function Field({
  label,
  value,
  onChange,
  placeholder,
  keyboard,
  keyboardType,
  hint,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  keyboard?: "default" | "decimal-pad" | "numeric";
  keyboardType?: "default" | "decimal-pad" | "numeric";
  hint?: string;
}) {
  return (
    <View style={s.field}>
      <Text style={s.label}>{label}</Text>
      <TextInput
        value={value}
        onChangeText={onChange}
        placeholder={placeholder ?? exampleFor(label)}
        placeholderTextColor={C.muted}
        keyboardType={keyboardType ?? keyboard ?? "default"}
        style={s.input}
        accessibilityLabel={label}
      />
      {!!hint && <Text style={s.hint}>{hint}</Text>}
    </View>
  );
}

export function Button({
  label,
  icon,
  onPress,
  secondary = false,
  disabled = false,
  grow = false,
}: {
  label: string;
  icon?: React.ComponentProps<typeof Ionicons>["name"];
  onPress: () => void;
  secondary?: boolean;
  disabled?: boolean;
  grow?: boolean;
}) {
  return (
    <Pressable
      disabled={disabled}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      style={[
        s.button,
        secondary && s.buttonSecondary,
        grow && { flex: 1 },
        disabled && { opacity: 0.45 },
      ]}
    >
      {!!icon && (
        <Ionicons name={icon} size={18} color={secondary ? C.gold : C.bg} />
      )}
      <Text style={[s.buttonText, secondary && { color: C.gold }]}>
        {label}
      </Text>
    </Pressable>
  );
}

export function Choice<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: { id: T; label: string }[];
  onChange: (v: T) => void;
}) {
  return (
    <View style={s.field}>
      <Text style={s.label}>{label}</Text>
      <View style={s.choices}>
        {options.map((option) => (
          <Pressable
            key={option.id}
            onPress={() => onChange(option.id)}
            accessibilityRole="radio"
            accessibilityLabel={option.label}
            accessibilityState={{ selected: value === option.id }}
            style={[s.choice, value === option.id && s.choiceActive]}
          >
            <Text
              style={{
                color: value === option.id ? C.gold : C.muted,
                fontWeight: "700",
              }}
            >
              {option.label}
            </Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}
