import { router, useLocalSearchParams } from "expo-router";
import { KeyboardAvoidingView, Platform, ScrollView } from "react-native";
import { ItemForm } from "../../../components/ItemForm";
import { ErrorView, Loading } from "../../../components/ui";
import { api } from "../../../lib/api";
import { useFocusLoad } from "../../../lib/hooks";
import { useI18n } from "../../../lib/i18n";

export default function EditItemScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t } = useI18n();
  const { data: item, error, loading } = useFocusLoad(() => api.item(id), [id]);
  if (loading) return <Loading />;
  if (error || !item) return <ErrorView message={error ?? t("err.notFound")} />;
  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <ScrollView contentContainerStyle={{ padding: 16 }} keyboardShouldPersistTaps="handled">
        <ItemForm
          initial={item}
          submitLabel={t("common.save")}
          onSubmit={async (data) => {
            await api.updateItem(id, data);
            router.back();
          }}
        />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
