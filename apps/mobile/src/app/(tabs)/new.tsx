import { router } from "expo-router";
import { useState } from "react";
import { ScrollView } from "react-native";
import { KeyboardSafe } from "../../components/KeyboardSafe";
import { ItemForm } from "../../components/ItemForm";
import { RequireAuth } from "../../components/RequireAuth";
import { api } from "../../lib/api";
import { useI18n } from "../../lib/i18n";

export default function NewItemScreen() {
  const { t } = useI18n();
  // Сақлангандан кейин формани тозалаш учун калитни ўзгартирамиз.
  const [formKey, setFormKey] = useState(0);
  return (
    <RequireAuth text={t("auth.requiredNewItem")}>
      <KeyboardSafe>
        <ScrollView contentContainerStyle={{ padding: 16 }} keyboardShouldPersistTaps="handled">
          <ItemForm
            key={formKey}
            submitLabel={t("form.publish")}
            onSubmit={async (data) => {
              const item = await api.createItem(data);
              setFormKey((k) => k + 1);
              router.push(`/items/${item.id}?created=1`);
            }}
          />
        </ScrollView>
      </KeyboardSafe>
    </RequireAuth>
  );
}
