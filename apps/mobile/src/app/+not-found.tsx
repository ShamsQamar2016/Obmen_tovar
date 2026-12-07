import { Stack } from "expo-router";
import { NotFoundView } from "../components/ui";
import { useI18n } from "../lib/i18n";

/** Мавжуд бўлмаган саҳифа (эски ёки нотўғри ҳавола): инглизча «Unmatched Route» ўрнига. */
export default function NotFound() {
  const { t } = useI18n();
  return (
    <>
      <Stack.Screen options={{ title: t("notFound.title") }} />
      <NotFoundView />
    </>
  );
}
