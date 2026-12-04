import { router } from "expo-router";
import { useAuth } from "../lib/auth";
import { Empty, Loading, Button } from "./ui";

/** Кирмаган фойдаланувчига кириш таклифини кўрсатади. */
export function RequireAuth({ children, text }: { children: React.ReactNode; text?: string }) {
  const { user, loading } = useAuth();
  if (loading) return <Loading />;
  if (!user) {
    return (
      <Empty title="Тизимга киринг" text={text ?? "Бу бўлимдан фойдаланиш учун Telegram орқали киринг."}>
        <Button title="✈️ Кириш" variant="telegram" onPress={() => router.push("/login")} />
      </Empty>
    );
  }
  return <>{children}</>;
}
