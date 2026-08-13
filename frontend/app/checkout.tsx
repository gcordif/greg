import { useState } from "react";
import {
  StyleSheet,
  Text,
  View,
  Pressable,
  TextInput,
  ActivityIndicator,
  Linking,
} from "react-native";
import { Image } from "expo-image";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";
import { KeyboardAwareScrollView, KeyboardStickyView } from "react-native-keyboard-controller";

import { colors, spacing, radius, fonts, shadow, formatRupiah } from "@/src/theme";
import { api, imageUrl } from "@/src/api";
import { useCart } from "@/src/context/CartContext";
import { useToast } from "@/src/context/ToastContext";

export default function Checkout() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { items, total, updateQty, removeItem, clear } = useCart();
  const { show } = useToast();

  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [note, setNote] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleOrder = async () => {
    if (!name.trim()) return show("Isi nama penerima dulu", "error");
    if (!phone.trim()) return show("Isi nomor HP dulu", "error");
    if (!address.trim()) return show("Isi alamat pengiriman dulu", "error");
    if (items.length === 0) return show("Keranjang masih kosong", "error");

    setSubmitting(true);
    try {
      const payload = {
        buyer_name: name.trim(),
        buyer_phone: phone.trim(),
        shipping_address: address.trim(),
        note: note.trim(),
        items: items.map((i) => ({
          card_id: i.card_id,
          name: i.name,
          price: i.price,
          quantity: i.quantity,
        })),
      };
      const res = await api.createOrder(payload);
      const link = res.whatsapp_link as string;
      const can = await Linking.canOpenURL(link);
      if (can) {
        await Linking.openURL(link);
      }
      clear();
      router.replace("/thankyou");
    } catch (e: any) {
      show(e.message || "Gagal membuat pesanan", "error");
    } finally {
      setSubmitting(false);
    }
  };

  if (items.length === 0) {
    return (
      <View style={styles.container} testID="checkout-screen">
        <StatusBar style="dark" />
        <Header insets={insets} onBack={() => router.back()} />
        <View style={styles.emptyWrap}>
          <View style={styles.emptyIcon}>
            <Ionicons name="cart-outline" size={48} color={colors.brand} />
          </View>
          <Text style={styles.emptyTitle}>Keranjang kosong</Text>
          <Text style={styles.emptySub}>Yuk pilih kartu Pokemon favoritmu dulu!</Text>
          <Pressable testID="shop-now-button" style={styles.shopBtn} onPress={() => router.replace("/categories")}>
            <Text style={styles.shopBtnText}>Mulai Belanja</Text>
          </Pressable>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.container} testID="checkout-screen">
      <StatusBar style="dark" />
      <Header insets={insets} onBack={() => router.back()} />

      <KeyboardAwareScrollView
        bottomOffset={100}
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
      >
        {/* Cart items */}
        <Text style={styles.sectionTitle}>Ringkasan Pesanan</Text>
        <View style={styles.cartCard}>
          {items.map((item, idx) => (
            <View key={item.card_id} style={[styles.cartRow, idx > 0 && styles.cartRowBorder]}>
              <View style={styles.thumb}>
                {item.image_url ? (
                  <Image source={{ uri: imageUrl(item.image_url) }} style={styles.thumbImg} contentFit="cover" />
                ) : (
                  <Ionicons name="image" size={22} color={colors.brand} />
                )}
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.itemName} numberOfLines={1}>{item.name}</Text>
                <Text style={styles.itemPrice}>{formatRupiah(item.price)}</Text>
              </View>
              <View style={styles.qtyBox}>
                <Pressable
                  testID={`qty-minus-${item.card_id}`}
                  style={styles.qtyBtn}
                  onPress={() => updateQty(item.card_id, item.quantity - 1)}
                >
                  <Ionicons name="remove" size={16} color={colors.onSurface} />
                </Pressable>
                <Text style={styles.qtyText}>{item.quantity}</Text>
                <Pressable
                  testID={`qty-plus-${item.card_id}`}
                  style={styles.qtyBtn}
                  onPress={() => updateQty(item.card_id, item.quantity + 1)}
                >
                  <Ionicons name="add" size={16} color={colors.onSurface} />
                </Pressable>
              </View>
              <Pressable testID={`remove-${item.card_id}`} style={styles.removeBtn} onPress={() => removeItem(item.card_id)}>
                <Ionicons name="trash-outline" size={18} color={colors.error} />
              </Pressable>
            </View>
          ))}
        </View>

        {/* Buyer form */}
        <Text style={styles.sectionTitle}>Data Pengiriman</Text>
        <View style={styles.formCard}>
          <Field label="Nama Penerima" testID="input-name" value={name} onChangeText={setName} placeholder="Nama lengkap" />
          <Field
            label="Nomor HP"
            testID="input-phone"
            value={phone}
            onChangeText={setPhone}
            placeholder="08xxxxxxxxxx"
            keyboardType="phone-pad"
          />
          <Field
            label="Alamat Pengiriman"
            testID="input-address"
            value={address}
            onChangeText={setAddress}
            placeholder="Jalan, No. rumah, kota, kode pos"
            multiline
          />
          <Field
            label="Catatan (opsional)"
            testID="input-note"
            value={note}
            onChangeText={setNote}
            placeholder="Contoh: kirim siang hari"
            multiline
          />
        </View>

        <View style={styles.totalRow}>
          <Text style={styles.totalLabel}>Total Bayar</Text>
          <Text style={styles.totalValue}>{formatRupiah(total)}</Text>
        </View>
      </KeyboardAwareScrollView>

      <KeyboardStickyView>
        <View style={[styles.ctaBar, { paddingBottom: insets.bottom + spacing.md }]}>
          <Pressable
            testID="order-whatsapp-button"
            disabled={submitting}
            style={({ pressed }) => [styles.cta, pressed && styles.ctaPressed, submitting && { opacity: 0.7 }]}
            onPress={handleOrder}
          >
            {submitting ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <>
                <Ionicons name="logo-whatsapp" size={22} color="#fff" />
                <Text style={styles.ctaText}>Pesan via WhatsApp</Text>
              </>
            )}
          </Pressable>
        </View>
      </KeyboardStickyView>
    </View>
  );
}

function Header({ insets, onBack }: { insets: any; onBack: () => void }) {
  return (
    <View style={[styles.header, { paddingTop: insets.top + spacing.sm }]}>
      <Pressable testID="back-button" style={styles.iconBtn} onPress={onBack}>
        <Ionicons name="chevron-back" size={24} color={colors.onSurface} />
      </Pressable>
      <Text style={styles.headerTitle}>Checkout</Text>
      <View style={{ width: 44 }} />
    </View>
  );
}

function Field({
  label,
  testID,
  value,
  onChangeText,
  placeholder,
  keyboardType,
  multiline,
}: {
  label: string;
  testID: string;
  value: string;
  onChangeText: (t: string) => void;
  placeholder: string;
  keyboardType?: any;
  multiline?: boolean;
}) {
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        testID={testID}
        style={[styles.input, multiline && styles.inputMultiline]}
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={colors.muted}
        keyboardType={keyboardType}
        multiline={multiline}
        returnKeyType={multiline ? "default" : "next"}
      />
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
  headerTitle: { fontFamily: fonts.displayBold, fontSize: 22, color: colors.onSurface },
  iconBtn: {
    width: 44,
    height: 44,
    borderRadius: radius.md,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.surfaceSecondary,
  },
  scroll: { padding: spacing.lg, paddingBottom: 140, gap: spacing.md },
  sectionTitle: { fontFamily: fonts.displaySemi, fontSize: 16, color: colors.onSurface, marginTop: spacing.sm },
  cartCard: { backgroundColor: colors.surfaceSecondary, borderRadius: radius.lg, padding: spacing.md, ...shadow.soft },
  cartRow: { flexDirection: "row", alignItems: "center", gap: spacing.md, paddingVertical: spacing.md },
  cartRowBorder: { borderTopWidth: 1, borderTopColor: colors.divider },
  thumb: {
    width: 48,
    height: 48,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceTertiary,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  thumbImg: { width: "100%", height: "100%" },
  itemName: { fontFamily: fonts.semibold, fontSize: 14, color: colors.onSurface },
  itemPrice: { fontFamily: fonts.medium, fontSize: 13, color: colors.brand, marginTop: 2 },
  qtyBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    backgroundColor: colors.surface,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.xs,
  },
  qtyBtn: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.surfaceSecondary,
  },
  qtyText: { fontFamily: fonts.semibold, fontSize: 14, color: colors.onSurface, minWidth: 16, textAlign: "center" },
  removeBtn: { padding: spacing.xs },
  formCard: { backgroundColor: colors.surfaceSecondary, borderRadius: radius.lg, padding: spacing.lg, gap: spacing.md, ...shadow.soft },
  field: { gap: spacing.xs },
  label: { fontFamily: fonts.semibold, fontSize: 13, color: colors.onSurface },
  input: {
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    fontFamily: fonts.regular,
    fontSize: 15,
    color: colors.onSurface,
  },
  inputMultiline: { minHeight: 72, textAlignVertical: "top" },
  totalRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: colors.surfaceTertiary,
    borderRadius: radius.lg,
    padding: spacing.lg,
    marginTop: spacing.sm,
  },
  totalLabel: { fontFamily: fonts.semibold, fontSize: 15, color: colors.onSurface },
  totalValue: { fontFamily: fonts.displayBold, fontSize: 22, color: colors.brand },
  ctaBar: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    backgroundColor: "rgba(250,248,245,0.97)",
    borderTopWidth: 1,
    borderTopColor: colors.divider,
  },
  cta: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.sm,
    backgroundColor: "#25D366",
    paddingVertical: spacing.lg,
    borderRadius: radius.pill,
    ...shadow.card,
  },
  ctaPressed: { transform: [{ scale: 0.98 }] },
  ctaText: { color: "#fff", fontFamily: fonts.displaySemi, fontSize: 17 },
  emptyWrap: { flex: 1, alignItems: "center", justifyContent: "center", padding: spacing["3xl"], gap: spacing.md },
  emptyIcon: {
    width: 96,
    height: 96,
    borderRadius: 48,
    backgroundColor: colors.surfaceTertiary,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: spacing.sm,
  },
  emptyTitle: { fontFamily: fonts.displayBold, fontSize: 20, color: colors.onSurface },
  emptySub: { fontFamily: fonts.regular, fontSize: 14, color: colors.muted, textAlign: "center" },
  shopBtn: {
    backgroundColor: colors.brand,
    paddingHorizontal: spacing["2xl"],
    paddingVertical: spacing.md,
    borderRadius: radius.pill,
    marginTop: spacing.md,
  },
  shopBtnText: { color: "#fff", fontFamily: fonts.semibold, fontSize: 15 },
});
