import { router } from "expo-router";
import { useAuth } from "../lib/auth";
import { useI18n } from "../lib/i18n";
import { Empty, Loading, Button } from "./ui";

/** Кирмаган фойдаланувчига кириш таклифини кўрсатади. */
export function RequireAuth({ children, text }: { children: React.ReactNode; text?: string }) {
  const { user, loading } = useAuth();
  const { t } = useI18n();
  if (loading) return <Loading />;
  if (!user) {
    return (
      <Empty title={t("auth.requiredTitle")} text={text ?? t("auth.requiredText")}>
        <Button title={t("login.telegram")} variant="telegram" onPress={() => router.push("/login")} />
      </Empty>
    );
  }
  return <>{children}</>;
}
