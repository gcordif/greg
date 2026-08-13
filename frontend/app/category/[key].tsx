import { useEffect, useState, useCallback, useMemo } from "react";
import {
  StyleSheet,
  Text,
  View,
  Pressable,
  FlatList,
  RefreshControl,
  ActivityIndicator,
  TextInput,
  ScrollView,
} from "react-native";
import { Image } from "expo-image";
import { useRouter, useLocalSearchParams } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";
import Animated, { FadeInDown } from "react-native-reanimated";

import { colors, spacing, radius, fonts, shadow, formatRupiah } from "@/src/theme";
import { api, imageUrl } from "@/src/api";
import { useCart } from "@/src/context/CartContext";
import { useToast } from "@/src/context/ToastContext";

type Card = {
  id: string;
  name: string;
  price: number;
  element?: string;
  rarity?: string;
  stock: number;
  description?: string;
  image_url?: string;
  image_path?: string;
};

export default function CardList() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ key: string; name?: string }>();
  const categoryName = params.name || params.key;
  const { addItem, count, total } = useCart();
  const { show } = useToast();

  const [cards, setCards] = useState<Card[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch] = useState("");
  const [sortMode, setSortMode] = useState<"new" | "asc" | "desc">("new");

  const displayed = useMemo(() => {
    let arr = cards;
    const q = search.trim().toLowerCase();
    if (q) {
      arr = arr.filter(
        (c) =>
          c.name.toLowerCase().includes(q) ||
          (c.element || "").toLowerCase().includes(q) ||
          (c.rarity || "").toLowerCase().includes(q)
      );
    }
    if (sortMode === "asc") arr = [...arr].sort((a, b) => a.price - b.price);
    else if (sortMode === "desc") arr = [...arr].sort((a, b) => b.price - a.price);
    return arr;
  }, [cards, search, sortMode]);

  const sortOptions: { key: "new" | "asc" | "desc"; label: string; icon: any }[] = [
    { key: "new", label: "Terbaru", icon: "time-outline" },
    { key: "asc", label: "Termurah", icon: "arrow-up" },
    { key: "desc", label: "Termahal", icon: "arrow-down" },
  ];

  const load = useCallback(async () => {
    try {
      setError(false);
      const data = await api.getCards(params.key);
      setCards(data);
    } catch {
      setError(true);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [params.key]);

  useEffect(() => {
    load();
  }, [load]);

  const handleAdd = (card: Card) => {
    addItem({
      card_id: card.id,
      name: card.name,
      price: card.price,
      image_url: card.image_url,
    });
    show(`${card.name} ditambahkan ke keranjang`, "success");
  };

  const renderItem = ({ item, index }: { item: Card; index: number }) => (
    <Animated.View entering={FadeInDown.delay(index * 60).springify()} style={styles.cardWrap}>
      <Pressable
        style={styles.card}
        testID={`product-card-${item.id}`}
        onPress={() => router.push(`/card/${item.id}`)}
      >
        <View style={styles.imageBox}>
          {item.image_url ? (
            <Image source={{ uri: imageUrl(item.image_url) }} style={styles.image} contentFit="cover" transition={200} />
          ) : (
            <Ionicons name="image" size={36} color={colors.brand} />
          )}
          {!!item.rarity && (
            <View style={styles.rarityChip}>
              <Text style={styles.rarityText}>{item.rarity}</Text>
            </View>
          )}
        </View>
        <View style={styles.cardBody}>
          <Text style={styles.cardName} numberOfLines={1}>{item.name}</Text>
          {!!item.element && (
            <View style={styles.elementRow}>
              <Ionicons name="flash" size={12} color={colors.muted} />
              <Text style={styles.elementText}>{item.element}</Text>
              <Text style={styles.stockText}>· stok {item.stock}</Text>
            </View>
          )}
          <View style={styles.priceRow}>
            <Text style={styles.price}>{formatRupiah(item.price)}</Text>
            <Pressable
              testID={`add-to-cart-${item.id}`}
              disabled={item.stock <= 0}
              style={({ pressed }) => [styles.addBtn, pressed && styles.pressed, item.stock <= 0 && styles.addBtnDisabled]}
              onPress={() => handleAdd(item)}
            >
              <Ionicons name="add" size={20} color={colors.onBrandPrimary} />
            </Pressable>
          </View>
        </View>
      </Pressable>
    </Animated.View>
  );

  return (
    <View style={styles.container} testID="cardlist-screen">
      <StatusBar style="dark" />
      <View style={[styles.header, { paddingTop: insets.top + spacing.sm }]}>
        <Pressable testID="back-button" style={styles.iconBtn} onPress={() => router.back()}>
          <Ionicons name="chevron-back" size={24} color={colors.onSurface} />
        </Pressable>
        <View style={styles.headerCenter}>
          <Text style={styles.headerTitle} numberOfLines={1}>{categoryName}</Text>
          <Text style={styles.headerSub}>Pilih kartu favoritmu</Text>
        </View>
        <Pressable testID="cart-button" style={styles.iconBtn} onPress={() => router.push("/checkout")}>
          <Ionicons name="cart" size={22} color={colors.onSurface} />
          {count > 0 && (
            <View style={styles.badge}>
              <Text style={styles.badgeText}>{count}</Text>
            </View>
          )}
        </Pressable>
      </View>

      {/* Search + sort (sticky) */}
      <View style={styles.filterBar}>
        <View style={styles.searchBox}>
          <Ionicons name="search" size={18} color={colors.muted} />
          <TextInput
            testID="search-input"
            style={styles.searchInput}
            value={search}
            onChangeText={setSearch}
            placeholder="Cari kartu..."
            placeholderTextColor={colors.muted}
            returnKeyType="search"
          />
          {search.length > 0 && (
            <Pressable testID="clear-search" onPress={() => setSearch("")}>
              <Ionicons name="close-circle" size={18} color={colors.muted} />
            </Pressable>
          )}
        </View>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.sortRow}
        >
          {sortOptions.map((opt) => {
            const active = sortMode === opt.key;
            return (
              <Pressable
                key={opt.key}
                testID={`sort-${opt.key}`}
                style={[styles.sortChip, active && styles.sortChipActive]}
                onPress={() => setSortMode(opt.key)}
              >
                <Ionicons name={opt.icon} size={14} color={active ? "#fff" : colors.onSurface} />
                <Text style={[styles.sortChipText, active && styles.sortChipTextActive]}>{opt.label}</Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={colors.brand} />
        </View>
      ) : error ? (
        <View style={styles.center}>
          <Ionicons name="cloud-offline" size={48} color={colors.muted} />
          <Text style={styles.emptyText}>Gagal memuat kartu.</Text>
          <Pressable testID="retry-button" style={styles.retryBtn} onPress={load}>
            <Text style={styles.retryText}>Coba Lagi</Text>
          </Pressable>
        </View>
      ) : (
        <FlatList
          data={displayed}
          keyExtractor={(i) => i.id}
          renderItem={renderItem}
          numColumns={2}
          columnWrapperStyle={{ gap: spacing.md }}
          contentContainerStyle={[styles.list, { paddingBottom: count > 0 ? 120 : spacing["3xl"] }]}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} tintColor={colors.brand} />
          }
          ListEmptyComponent={
            <View style={styles.center}>
              <Ionicons name="albums-outline" size={48} color={colors.muted} />
              <Text style={styles.emptyText}>
                {search ? "Kartu tidak ditemukan." : "Belum ada kartu di kategori ini."}
              </Text>
            </View>
          }
        />
      )}

      {count > 0 && (
        <Animated.View
          entering={FadeInDown.springify()}
          style={[styles.cartBar, { paddingBottom: insets.bottom + spacing.md }]}
        >
          <Pressable testID="go-to-checkout-button" style={styles.cartBtn} onPress={() => router.push("/checkout")}>
            <View style={styles.cartCountCircle}>
              <Text style={styles.cartCountText}>{count}</Text>
            </View>
            <Text style={styles.cartBtnText}>Lihat Keranjang</Text>
            <Text style={styles.cartBtnTotal}>{formatRupiah(total)}</Text>
          </Pressable>
        </Animated.View>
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
  headerSub: { fontFamily: fonts.regular, fontSize: 12, color: colors.muted },
  filterBar: {
    backgroundColor: colors.surface,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.divider,
    gap: spacing.sm,
  },
  searchBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    backgroundColor: colors.surfaceSecondary,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.lg,
    height: 44,
    borderWidth: 1,
    borderColor: colors.border,
  },
  searchInput: { flex: 1, fontFamily: fonts.regular, fontSize: 15, color: colors.onSurface, paddingVertical: 0 },
  sortRow: { gap: spacing.sm, paddingRight: spacing.lg },
  sortChip: {
    flexShrink: 0,
    height: 36,
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs,
    paddingHorizontal: spacing.md,
    borderRadius: radius.pill,
    backgroundColor: colors.surfaceSecondary,
    borderWidth: 1,
    borderColor: colors.border,
  },
  sortChipActive: { backgroundColor: colors.brand, borderColor: colors.brand },
  sortChipText: { fontFamily: fonts.semibold, fontSize: 13, color: colors.onSurface },
  sortChipTextActive: { color: "#fff" },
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
  list: { padding: spacing.lg, gap: spacing.md },
  cardWrap: { flex: 1 },
  card: {
    flex: 1,
    backgroundColor: colors.surfaceSecondary,
    borderRadius: radius.lg,
    overflow: "hidden",
    ...shadow.soft,
  },
  imageBox: {
    aspectRatio: 0.9,
    backgroundColor: colors.surfaceTertiary,
    alignItems: "center",
    justifyContent: "center",
  },
  image: { width: "100%", height: "100%" },
  rarityChip: {
    position: "absolute",
    top: spacing.sm,
    left: spacing.sm,
    backgroundColor: colors.brandSecondary,
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    borderRadius: radius.sm,
  },
  rarityText: { fontFamily: fonts.semibold, fontSize: 10, color: colors.onBrandSecondary },
  cardBody: { padding: spacing.md, gap: spacing.xs },
  cardName: { fontFamily: fonts.displaySemi, fontSize: 15, color: colors.onSurface },
  elementRow: { flexDirection: "row", alignItems: "center", gap: 3 },
  elementText: { fontFamily: fonts.regular, fontSize: 12, color: colors.muted },
  stockText: { fontFamily: fonts.regular, fontSize: 12, color: colors.muted },
  priceRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: spacing.xs,
  },
  price: { fontFamily: fonts.displayBold, fontSize: 15, color: colors.brand, flexShrink: 1 },
  addBtn: {
    width: 36,
    height: 36,
    borderRadius: radius.md,
    backgroundColor: colors.brand,
    alignItems: "center",
    justifyContent: "center",
  },
  addBtnDisabled: { backgroundColor: colors.borderStrong },
  pressed: { transform: [{ scale: 0.9 }] },
  center: { flex: 1, alignItems: "center", justifyContent: "center", padding: spacing["3xl"], gap: spacing.md, minHeight: 300 },
  emptyText: { fontFamily: fonts.medium, fontSize: 15, color: colors.muted, textAlign: "center" },
  retryBtn: {
    backgroundColor: colors.brand,
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.md,
    borderRadius: radius.pill,
  },
  retryText: { color: "#fff", fontFamily: fonts.semibold },
  cartBar: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    backgroundColor: "rgba(250,248,245,0.95)",
    borderTopWidth: 1,
    borderTopColor: colors.divider,
  },
  cartBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    backgroundColor: colors.surfaceInverse,
    paddingVertical: spacing.lg,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.pill,
    ...shadow.card,
  },
  cartCountCircle: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: colors.brand,
    alignItems: "center",
    justifyContent: "center",
  },
  cartCountText: { color: "#fff", fontFamily: fonts.semibold, fontSize: 13 },
  cartBtnText: { flex: 1, color: "#fff", fontFamily: fonts.semibold, fontSize: 16 },
  cartBtnTotal: { color: colors.brandSecondary, fontFamily: fonts.displaySemi, fontSize: 16 },
});
