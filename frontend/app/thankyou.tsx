import { StyleSheet, Text, View, Pressable } from "react-native";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";
import Animated, { FadeInDown, ZoomIn, FadeIn } from "react-native-reanimated";

import { colors, spacing, radius, fonts, shadow } from "@/src/theme";

export default function ThankYou() {
  const router = useRouter();
  const insets = useSafeAreaInsets();

  return (
    <View style={[styles.container, { paddingTop: insets.top, paddingBottom: insets.bottom }]} testID="thankyou-screen">
      <StatusBar style="dark" />
      <View style={styles.content}>
        <Animated.View entering={ZoomIn.springify().damping(8)} style={styles.iconCircle}>
          <Ionicons name="checkmark" size={64} color="#fff" />
        </Animated.View>

        <Animated.View entering={FadeInDown.delay(200).springify()} style={styles.textWrap}>
          <Text style={styles.title}>Terima Kasih! 🎉</Text>
          <Text style={styles.subtitle}>
            Pesananmu sudah kami kirim ke WhatsApp G Pokeshop. Silakan lanjutkan chat untuk
            konfirmasi pembayaran & pengiriman.
          </Text>
        </Animated.View>

        <Animated.View entering={FadeIn.delay(500)} style={styles.confettiRow}>
          <Ionicons name="sparkles" size={20} color={colors.brandSecondary} />
          <Ionicons name="ellipse" size={14} color={colors.brand} />
          <Ionicons name="star" size={18} color={colors.brandSecondary} />
        </Animated.View>
      </View>

      <Animated.View entering={FadeInDown.delay(400).springify()} style={styles.footer}>
        <Pressable testID="back-to-shop-button" style={styles.primaryBtn} onPress={() => router.replace("/categories")}>
          <Ionicons name="storefront" size={20} color="#fff" />
          <Text style={styles.primaryText}>Belanja Lagi</Text>
        </Pressable>
        <Pressable testID="home-button" style={styles.secondaryBtn} onPress={() => router.replace("/")}>
          <Text style={styles.secondaryText}>Kembali ke Beranda</Text>
        </Pressable>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.surface },
  content: { flex: 1, alignItems: "center", justifyContent: "center", padding: spacing.xl, gap: spacing.xl },
  iconCircle: {
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: colors.success,
    alignItems: "center",
    justifyContent: "center",
    ...shadow.card,
  },
  textWrap: { alignItems: "center", gap: spacing.sm },
  title: { fontFamily: fonts.displayBold, fontSize: 30, color: colors.onSurface },
  subtitle: { fontFamily: fonts.regular, fontSize: 15, color: colors.muted, textAlign: "center", lineHeight: 22, paddingHorizontal: spacing.md },
  confettiRow: { flexDirection: "row", alignItems: "center", gap: spacing.md },
  footer: { padding: spacing.lg, gap: spacing.md },
  primaryBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.sm,
    backgroundColor: colors.brand,
    paddingVertical: spacing.lg,
    borderRadius: radius.pill,
    ...shadow.card,
  },
  primaryText: { color: "#fff", fontFamily: fonts.displaySemi, fontSize: 17 },
  secondaryBtn: { alignItems: "center", paddingVertical: spacing.md },
  secondaryText: { color: colors.muted, fontFamily: fonts.semibold, fontSize: 15 },
});
