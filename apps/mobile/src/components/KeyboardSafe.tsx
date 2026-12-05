import { useEffect, useRef, useState, type ComponentRef, type ReactNode } from "react";
import { Keyboard, LayoutAnimation, Platform, View, type ViewStyle } from "react-native";

/**
 * Клавиатура очилганда ичидаги контентни клавиатура устига кўтаради.
 *
 * Android'да илова энди экранни тўлиқ эгаллайди (edge-to-edge): клавиатура очилганда ойна
 * кичраймайди ва пастдаги майдонлар клавиатура остида қолади. Шунинг учун клавиатура юқори
 * чегараси ва шу блокнинг пастки чегарасини экран координаталарида солиштириб, фарқ қадар
 * пастдан жой қолдирамиз. Ичидаги ScrollView кичраяди ва ёзилаётган майдон кўринишда қолади.
 * Сарлавҳа ва пастки меню баландлигини ҳисоблаш шарт эмас — ўлчов экран бўйича.
 */
export function KeyboardSafe({ children, style }: { children: ReactNode; style?: ViewStyle }) {
  const outer = useRef<ComponentRef<typeof View>>(null);
  const [pad, setPad] = useState(0);

  useEffect(() => {
    if (Platform.OS === "web") return;
    const showEvent = Platform.OS === "ios" ? "keyboardWillShow" : "keyboardDidShow";
    const hideEvent = Platform.OS === "ios" ? "keyboardWillHide" : "keyboardDidHide";
    const animate = (duration?: number) =>
      LayoutAnimation.configureNext({ duration: Math.max(duration ?? 0, 120), update: { type: "keyboard" } });

    const show = Keyboard.addListener(showEvent, (e) => {
      outer.current?.measureInWindow((_x, y, _w, h) => {
        const overlap = Math.max(0, Math.round(y + h - e.endCoordinates.screenY));
        animate(e.duration);
        setPad(overlap);
      });
    });
    const hide = Keyboard.addListener(hideEvent, (e) => {
      animate(e?.duration);
      setPad(0);
    });
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);

  return (
    <View ref={outer} style={[{ flex: 1 }, style]} collapsable={false}>
      <View style={{ flex: 1, marginBottom: pad }}>{children}</View>
    </View>
  );
}
