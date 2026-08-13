import { useEffect, useState } from "react";
import { StyleSheet, Text, View, Pressable, ScrollView, ActivityIndicator } from "react-native";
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
  category: string;
  price: number;
  element?: string;
  rarity?: string;
  stock: number;
  description?: string;
  image_url?: string;
  image_path?: string;
};

export default function CardDetail() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { addItem, count } = useCart();
  const { show } = useToast();

  const [card, setCard] = useState<Card | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        setError(false);
        const data = await api.getCard(id);
        setCard(data);
      } catch {
        setError(true);
      } finally {
        setLoading(false);
      }
    })();
  }, [id]);

  const handleAdd = () => {
    if (!card) return;
    addItem({ card_id: card.id, name: card.name, price: card.price, image_url: card.image_url });
    show(`${card.name} ditambahkan ke keranjang`, "success");
  };

  return (
    <View style={styles.container} testID="card-detail-screen">
      <StatusBar style="dark" />
      <View style={[styles.header, { paddingTop: insets.top + spacing.sm }]}>
        <Pressable testID="back-button" style={styles.iconBtn} onPress={() => router.back()}>
          <Ionicons name="chevron-back" size={24} color={colors.onSurface} />
        </Pressable>
        <Text style={styles.headerTitle}>Detail Kartu</Text>
        <Pressable testID="cart-button" style={styles.iconBtn} onPress={() => router.push("/checkout")}>
          <Ionicons name="cart" size={22} color={colors.onSurface} />
          {count > 0 && (
            <View style={styles.badge}><Text style={styles.badgeText}>{count}</Text></View>
          )}
        </Pressable>
      </View>

      {loading ? (
        <View style={styles.center}><ActivityIndicator size="large" color={colors.brand} /></View>
      ) : error || !card ? (
        <View style={styles.center}>
          <Ionicons name="cloud-offline" size={48} color={colors.muted} />
          <Text style={styles.emptyText}>Kartu tidak ditemukan.</Text>
        </View>
      ) : (
        <>
          <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
            <Animated.View entering={FadeInDown.springify()} style={styles.imageWrap}>
              {card.image_url ? (
                <Image source={{ uri: imageUrl(card.image_url) }} style={styles.image} contentFit="contain" transition={200} />
              ) : (
                <Ionicons name="image" size={60} color={colors.brand} />
              )}
              {!!card.rarity && (
                <View style={styles.rarityChip}><Text style={styles.rarityText}>{card.rarity}</Text></View>
              )}
            </Animated.View>

            <Animated.View entering={FadeInDown.delay(120).springify()} style={styles.body}>
              <Text style={styles.name}>{card.name}</Text>
              <Text style={styles.price}>{formatRupiah(card.price)}</Text>

              <View style={styles.specGrid}>
                <Spec icon="flash" label="Elemen" value={card.element || "-"} />
                <Spec icon="ribbon" label="Rarity" value={card.rarity || "-"} />
                <Spec icon="albums" label="Kategori" value={card.category} />
                <Spec icon="cube" label="Stok" value={String(card.stock)} />
              </View>

              {!!card.description && (
                <View style={styles.descBox}>
                  <Text style={styles.descTitle}>Deskripsi</Text>
                  <Text style={styles.descText}>{card.description}</Text>
                </View>
              )}
            </Animated.View>
          </ScrollView>

          <View style={[styles.ctaBar, { paddingBottom: insets.bottom + spacing.md }]}>
            <View style={styles.ctaPrice}>
              <Text style={styles.ctaPriceLabel}>Harga</Text>
              <Text style={styles.ctaPriceValue}>{formatRupiah(card.price)}</Text>
            </View>
            <Pressable
              testID="detail-add-to-cart"
              disabled={card.stock <= 0}
              style={({ pressed }) => [styles.addBtn, pressed && { transform: [{ scale: 0.98 }] }, card.stock <= 0 && styles.addBtnDisabled]}
              onPress={handleAdd}
            >
              <Ionicons name="cart" size={20} color="#fff" />
              <Text style={styles.addBtnText}>{card.stock <= 0 ? "Stok Habis" : "Tambah ke Keranjang"}</Text>
            </Pressable>
          </View>
        </>
      )}
    </View>
  );
}

function Spec({ icon, label, value }: { icon: any; label: string; value: string }) {
  return (
    <View style={styles.spec}>
      <View style={styles.specIcon}><Ionicons name={icon} size={16} color={colors.brand} /></View>
      <View style={{ flex: 1 }}>
        <Text style={styles.specLabel}>{label}</Text>
        <Text style={styles.specValue} numberOfLines={1}>{value}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.surface },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: spacing.md,
    paddingBottom: spacing.md,
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.divider,
  },
  headerTitle: { fontFamily: fonts.displayBold, fontSize: 20, color: colors.onSurface },
  iconBtn: { width: 44, height: 44, borderRadius: radius.md, alignItems: "center", justifyContent: "center", backgroundColor: colors.surfaceSecondary },
  badge: { position: "absolute", top: 4, right: 4, minWidth: 18, height: 18, paddingHorizontal: 4, borderRadius: 9, backgroundColor: colors.brand, alignItems: "center", justifyContent: "center" },
  badgeText: { color: "#fff", fontFamily: fonts.semibold, fontSize: 10 },
  center: { flex: 1, alignItems: "center", justifyContent: "center", gap: spacing.md },
  emptyText: { fontFamily: fonts.medium, fontSize: 15, color: colors.muted },
  scroll: { padding: spacing.lg, paddingBottom: 140, gap: spacing.lg },
  imageWrap: {
    height: 340,
    borderRadius: radius.lg,
    backgroundColor: colors.surfaceTertiary,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
    ...shadow.card,
  },
  image: { width: "100%", height: "100%" },
  rarityChip: { position: "absolute", top: spacing.md, left: spacing.md, backgroundColor: colors.brandSecondary, paddingHorizontal: spacing.md, paddingVertical: 4, borderRadius: radius.sm },
  rarityText: { fontFamily: fonts.semibold, fontSize: 12, color: colors.onBrandSecondary },
  body: { gap: spacing.md },
  name: { fontFamily: fonts.displayBold, fontSize: 28, color: colors.onSurface },
  price: { fontFamily: fonts.displaySemi, fontSize: 22, color: colors.brand, marginTop: -spacing.sm },
  specGrid: { flexDirection: "row", flexWrap: "wrap", gap: spacing.md },
  spec: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    width: "47%",
    backgroundColor: colors.surfaceSecondary,
    borderRadius: radius.md,
    padding: spacing.md,
    ...shadow.soft,
  },
  specIcon: { width: 32, height: 32, borderRadius: 16, backgroundColor: colors.surfaceTertiary, alignItems: "center", justifyContent: "center" },
  specLabel: { fontFamily: fonts.regular, fontSize: 11, color: colors.muted },
  specValue: { fontFamily: fonts.semibold, fontSize: 14, color: colors.onSurface },
  descBox: { backgroundColor: colors.surfaceSecondary, borderRadius: radius.lg, padding: spacing.lg, ...shadow.soft },
  descTitle: { fontFamily: fonts.displaySemi, fontSize: 15, color: colors.onSurface, marginBottom: spacing.xs },
  descText: { fontFamily: fonts.regular, fontSize: 14, color: colors.onSurface, lineHeight: 21 },
  ctaBar: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    backgroundColor: "rgba(250,248,245,0.97)",
    borderTopWidth: 1,
    borderTopColor: colors.divider,
  },
  ctaPrice: {},
  ctaPriceLabel: { fontFamily: fonts.regular, fontSize: 11, color: colors.muted },
  ctaPriceValue: { fontFamily: fonts.displayBold, fontSize: 18, color: colors.onSurface },
  addBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.sm,
    backgroundColor: colors.brand,
    paddingVertical: spacing.lg,
    borderRadius: radius.pill,
    ...shadow.card,
  },
  addBtnDisabled: { backgroundColor: colors.borderStrong },
  addBtnText: { color: "#fff", fontFamily: fonts.displaySemi, fontSize: 15 },
});
