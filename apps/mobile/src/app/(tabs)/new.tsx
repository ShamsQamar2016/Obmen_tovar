import { router } from "expo-router";
import { useState } from "react";
import { KeyboardAvoidingView, Platform, ScrollView } from "react-native";
import { ItemForm } from "../../components/ItemForm";
import { RequireAuth } from "../../components/RequireAuth";
import { api } from "../../lib/api";

export default function NewItemScreen() {
  // Сақлангандан кейин формани тозалаш учун калитни ўзгартирамиз.
  const [formKey, setFormKey] = useState(0);
  return (
    <RequireAuth text="Буюм жойлаш учун Telegram орқали киринг.">
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView contentContainerStyle={{ padding: 16 }} keyboardShouldPersistTaps="handled">
          <ItemForm
            key={formKey}
            submitLabel="Жойлаш"
            onSubmit={async (data) => {
              const item = await api.createItem(data);
              setFormKey((k) => k + 1);
              router.push(`/items/${item.id}`);
            }}
          />
        </ScrollView>
      </KeyboardAvoidingView>
    </RequireAuth>
  );
}
