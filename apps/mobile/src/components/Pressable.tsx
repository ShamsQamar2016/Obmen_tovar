import type { ComponentProps } from "react";
import { Pressable as RNPressable } from "react-native";
import { tap } from "../lib/haptics";

/**
 * React Native Pressable, фақат босилганда енгил титрайди.
 * haptic={false} — титрамасин (масалан, пастдан чиқадиган ойнанинг ичидаги бўш жой).
 */
export function Pressable({ haptic = true, onPress, ...props }: ComponentProps<typeof RNPressable> & { haptic?: boolean }) {
  return (
    <RNPressable
      {...props}
      onPress={
        onPress &&
        ((e) => {
          if (haptic) tap();
          onPress(e);
        })
      }
    />
  );
}
