import { router, useLocalSearchParams } from "expo-router";
import { KeyboardAvoidingView, Platform, ScrollView } from "react-native";
import { ItemForm } from "../../../components/ItemForm";
import { ErrorView, Loading } from "../../../components/ui";
import { api } from "../../../lib/api";
import { useFocusLoad } from "../../../lib/hooks";

export default function EditItemScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data: item, error, loading } = useFocusLoad(() => api.item(id), [id]);
  if (loading) return <Loading />;
  if (error || !item) return <ErrorView message={error ?? "Топилмади"} />;
  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <ScrollView contentContainerStyle={{ padding: 16 }} keyboardShouldPersistTaps="handled">
        <ItemForm
          initial={item}
          submitLabel="Сақлаш"
          onSubmit={async (data) => {
            await api.updateItem(id, data);
            router.back();
          }}
        />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
