import { StyleSheet, Text, View, Pressable, Dimensions } from "react-native";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";
import Animated, { FadeInDown, FadeIn } from "react-native-reanimated";

import { colors, spacing, radius, fonts, shadow } from "@/src/theme";

const { height } = Dimensions.get("window");
const WELCOME_BG = "https://images.unsplash.com/photo-1636391671086-6b4b776cd031";

export default function Welcome() {
  const router = useRouter();
  const insets = useSafeAreaInsets();

  return (
    <View style={styles.container} testID="welcome-screen">
      <StatusBar style="light" />
      <Image source={{ uri: WELCOME_BG }} style={StyleSheet.absoluteFill} contentFit="cover" transition={300} />
      <LinearGradient
        colors={["rgba(33,33,33,0.1)", "rgba(33,33,33,0.55)", "rgba(33,33,33,0.95)"]}
        locations={[0, 0.5, 1]}
        style={StyleSheet.absoluteFill}
      />

      <View style={[styles.topBar, { paddingTop: insets.top + spacing.sm }]}>
        <Animated.View entering={FadeIn.delay(200)} style={styles.badge}>
          <Ionicons name="sparkles" size={14} color={colors.brandSecondary} />
          <Text style={styles.badgeText}>Trading Card Shop</Text>
        </Animated.View>
      </View>

      <View style={[styles.bottom, { paddingBottom: insets.bottom + spacing.xl }]}>
        <Animated.View entering={FadeInDown.delay(150).springify()}>
          <View style={styles.pokeball}>
            <Ionicons name="ellipse" size={16} color={colors.brand} />
          </View>
          <Text style={styles.title}>G Pokeshop</Text>
          <Text style={styles.subtitle}>
            Koleksi kartu Pokemon, Trainer & Energy asli. Temukan kartu impianmu di sini!
          </Text>
        </Animated.View>

        <Animated.View entering={FadeInDown.delay(350).springify()}>
          <Pressable
            testID="buy-a-card-button"
            style={({ pressed }) => [styles.cta, pressed && styles.ctaPressed]}
            onPress={() => router.push("/categories")}
          >
            <Text style={styles.ctaText}>Buy a Card</Text>
            <Ionicons name="arrow-forward" size={20} color={colors.onBrandPrimary} />
          </Pressable>
        </Animated.View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.surfaceInverse },
  topBar: { paddingHorizontal: spacing.lg },
  badge: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs,
    alignSelf: "flex-start",
    backgroundColor: "rgba(255,255,255,0.15)",
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: radius.pill,
  },
  badgeText: { color: "#fff", fontFamily: fonts.medium, fontSize: 12 },
  bottom: {
    flex: 1,
    justifyContent: "flex-end",
    paddingHorizontal: spacing.lg,
    gap: spacing.xl,
    minHeight: height * 0.45,
  },
  pokeball: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.brandSecondary,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: spacing.md,
  },
  title: { color: "#fff", fontFamily: fonts.displayBold, fontSize: 48, lineHeight: 52 },
  subtitle: {
    color: "rgba(255,255,255,0.85)",
    fontFamily: fonts.regular,
    fontSize: 16,
    marginTop: spacing.sm,
    lineHeight: 22,
  },
  cta: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.sm,
    backgroundColor: colors.brandPrimary,
    paddingVertical: spacing.lg,
    borderRadius: radius.pill,
    ...shadow.card,
  },
  ctaPressed: { transform: [{ scale: 0.97 }], opacity: 0.95 },
  ctaText: { color: colors.onBrandPrimary, fontFamily: fonts.displaySemi, fontSize: 18 },
});
