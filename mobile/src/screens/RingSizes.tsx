import React, { useState } from "react";
import { View, Text, TextInput } from "react-native";
import { C, s } from "../theme";
import { Header, Card } from "../components/ui";
import { ringSizeForDiameter } from "../domain/gold";

export default function RingSizes() {
  const [diameter, setDiameter] = useState(""),
    [circumference, setCircumference] = useState("");
  const d =
    Number(diameter) > 0
      ? Number(diameter)
      : Number(circumference) > 0
        ? Number(circumference) / Math.PI
        : 0;
  const result = ringSizeForDiameter(d);
  const field = (label: string, value: string, set: (v: string) => void) => (
    <View>
      <Text style={s.label}>{label}</Text>
      <TextInput
        value={value}
        onChangeText={set}
        keyboardType="decimal-pad"
        placeholder="مثال: 17.3"
        placeholderTextColor={C.muted}
        style={s.input}
      />
    </View>
  );
  return (
    <>
      <Header title="مقاسات الخواتم" sub="مطابقة القطر الداخلي لأقرب مقاس" />
      <Card>
        {field("القطر الداخلي (مم)", diameter, (v) => {
          setDiameter(v);
          setCircumference("");
        })}
        {field("أو المحيط الداخلي (مم)", circumference, (v) => {
          setCircumference(v);
          setDiameter("");
        })}
        <Text style={s.note}>
          قِس القطر من الحافة الداخلية إلى الحافة المقابلة، أو قِس المحيط الداخلي
          للخاتم.
        </Text>
      </Card>
      {result && (
        <Card style={s.hero}>
          <Text style={s.muted}>أقرب مقاس مطابق</Text>
          <Text style={s.total}>
            US {result.us} <Text style={s.gold}>· EU {result.eu}</Text>
          </Text>
          <View style={s.resultRow}>
            <Text style={s.white}>القطر</Text>
            <Text style={s.resultValue}>{result.mm} مم</Text>
          </View>
          <View style={s.resultRow}>
            <Text style={s.white}>المحيط</Text>
            <Text style={s.resultValue}>{result.circumMm} مم</Text>
          </View>
          <Text style={s.note}>
            المقاس الأقرب من جدول المقاسات المستعاد من التطبيق الأصلي. يفضّل
            القياس بأداة مخصصة للتأكد.
          </Text>
        </Card>
      )}
    </>
  );
}
