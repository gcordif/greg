import { useEffect, useState, useCallback } from "react";
import {
  StyleSheet,
  Text,
  View,
  Pressable,
  FlatList,
  RefreshControl,
  ActivityIndicator,
} from "react-native";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";
import Animated, { FadeInDown } from "react-native-reanimated";

import { colors, spacing, radius, fonts, shadow } from "@/src/theme";
import { api, imageUrl } from "@/src/api";
import { useCart } from "@/src/context/CartContext";

type Category = { id: string; key: string; name: string; image_url?: string };

export default function Categories() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { count } = useCart();
  const [cats, setCats] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      setError(false);
      const data = await api.getCategories();
      setCats(data);
    } catch {
      setError(true);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const renderItem = ({ item, index }: { item: Category; index: number }) => (
    <Animated.View entering={FadeInDown.delay(index * 80).springify()} style={styles.cardWrap}>
      <Pressable
        testID={`category-card-${item.key}`}
        style={({ pressed }) => [styles.card, pressed && styles.pressed]}
        onPress={() => router.push(`/category/${item.key}?name=${encodeURIComponent(item.name)}`)}
      >
        <View style={styles.imageBox}>
          {item.image_url ? (
            <Image source={{ uri: imageUrl(item.image_url) }} style={styles.image} contentFit="cover" transition={200} />
          ) : (
            <Ionicons name="albums" size={40} color={colors.brand} />
          )}
          <LinearGradient
            colors={["transparent", "rgba(0,0,0,0.35)"]}
            style={styles.imageScrim}
          />
        </View>
        <View style={styles.cardFooter}>
          <Text style={styles.cardName}>{item.name}</Text>
          <View style={styles.arrowChip}>
            <Ionicons name="arrow-forward" size={16} color={colors.onBrandPrimary} />
          </View>
        </View>
      </Pressable>
    </Animated.View>
  );

  return (
    <View style={styles.container} testID="categories-screen">
      <StatusBar style="dark" />
      {/* Sticky header */}
      <View style={[styles.header, { paddingTop: insets.top + spacing.sm }]}>
        <Pressable testID="back-button" style={styles.iconBtn} onPress={() => router.back()}>
          <Ionicons name="chevron-back" size={24} color={colors.onSurface} />
        </Pressable>
        <View style={styles.headerCenter}>
          <Text style={styles.headerTitle}>Pilih Kategori</Text>
          <Text style={styles.headerSub}>G Pokeshop</Text>
        </View>
        <View style={styles.headerRight}>
          <Pressable testID="cart-button" style={styles.iconBtn} onPress={() => router.push("/checkout")}>
            <Ionicons name="cart" size={22} color={colors.onSurface} />
            {count > 0 && (
              <View style={styles.badge}>
                <Text style={styles.badgeText}>{count}</Text>
              </View>
            )}
          </Pressable>
          <Pressable testID="admin-button" style={styles.iconBtn} onPress={() => router.push("/admin")}>
            <Ionicons name="lock-closed" size={20} color={colors.onSurface} />
          </Pressable>
        </View>
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={colors.brand} />
        </View>
      ) : error ? (
        <View style={styles.center}>
          <Ionicons name="cloud-offline" size={48} color={colors.muted} />
          <Text style={styles.emptyText}>Gagal memuat kategori.</Text>
          <Pressable testID="retry-button" style={styles.retryBtn} onPress={load}>
            <Text style={styles.retryText}>Coba Lagi</Text>
          </Pressable>
        </View>
      ) : (
        <FlatList
          data={cats}
          keyExtractor={(i) => i.id}
          renderItem={renderItem}
          numColumns={2}
          columnWrapperStyle={{ gap: spacing.md }}
          contentContainerStyle={styles.list}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} tintColor={colors.brand} />
          }
          ListEmptyComponent={
            <View style={styles.center}>
              <Ionicons name="file-tray" size={48} color={colors.muted} />
              <Text style={styles.emptyText}>Belum ada kategori.</Text>
            </View>
          }
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.surface },
  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: spacing.md,
    paddingBottom: spacing.md,
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.divider,
    gap: spacing.sm,
  },
  headerCenter: { flex: 1 },
  headerTitle: { fontFamily: fonts.displayBold, fontSize: 22, color: colors.onSurface },
  headerSub: { fontFamily: fonts.medium, fontSize: 12, color: colors.brand },
  headerRight: { flexDirection: "row", gap: spacing.xs },
  iconBtn: {
    width: 44,
    height: 44,
    borderRadius: radius.md,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.surfaceSecondary,
  },
  badge: {
    position: "absolute",
    top: 4,
    right: 4,
    minWidth: 18,
    height: 18,
    paddingHorizontal: 4,
    borderRadius: 9,
    backgroundColor: colors.brand,
    alignItems: "center",
    justifyContent: "center",
  },
  badgeText: { color: "#fff", fontFamily: fonts.semibold, fontSize: 10 },
  list: { padding: spacing.lg, gap: spacing.md, paddingBottom: spacing["3xl"] },
  cardWrap: { flex: 1 },
  card: {
    flex: 1,
    backgroundColor: colors.surfaceSecondary,
    borderRadius: radius.lg,
    overflow: "hidden",
    ...shadow.card,
  },
  pressed: { transform: [{ scale: 0.97 }] },
  imageBox: {
    aspectRatio: 1,
    backgroundColor: colors.surfaceTertiary,
    alignItems: "center",
    justifyContent: "center",
  },
  image: { width: "100%", height: "100%" },
  imageScrim: { position: "absolute", left: 0, right: 0, bottom: 0, height: "40%" },
  cardFooter: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    padding: spacing.md,
  },
  cardName: { fontFamily: fonts.displaySemi, fontSize: 16, color: colors.onSurface, flexShrink: 1 },
  arrowChip: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: colors.brand,
    alignItems: "center",
    justifyContent: "center",
  },
  center: { flex: 1, alignItems: "center", justifyContent: "center", padding: spacing["3xl"], gap: spacing.md },
  emptyText: { fontFamily: fonts.medium, fontSize: 15, color: colors.muted },
  retryBtn: {
    backgroundColor: colors.brand,
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.md,
    borderRadius: radius.pill,
  },
  retryText: { color: "#fff", fontFamily: fonts.semibold },
});
