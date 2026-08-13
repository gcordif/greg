import { useEffect, useState, useCallback } from "react";
import {
  StyleSheet,
  Text,
  View,
  Pressable,
  TextInput,
  ActivityIndicator,
  FlatList,
  Modal,
  Linking,
} from "react-native";
import { Image } from "expo-image";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";
import { KeyboardAwareScrollView } from "react-native-keyboard-controller";
import * as ImagePicker from "expo-image-picker";

import { colors, spacing, radius, fonts, shadow, formatRupiah } from "@/src/theme";
import { api, adminApi, imageUrl, adminLogin, getAdminPassword, setAdminPassword, clearAdminPassword } from "@/src/api";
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
  image_path?: string;
  image_url?: string;
};
type Category = { id: string; key: string; name: string };

const emptyForm = {
  name: "",
  category: "pokemon",
  price: "",
  element: "",
  rarity: "",
  stock: "1",
  description: "",
  image_path: "",
  image_url: "",
};

export default function Admin() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { show } = useToast();

  const [authed, setAuthed] = useState(false);
  const [checking, setChecking] = useState(true);
  const [password, setPassword] = useState("");
  const [loggingIn, setLoggingIn] = useState(false);

  const [cards, setCards] = useState<Card[]>([]);
  const [cats, setCats] = useState<Category[]>([]);
  const [loading, setLoading] = useState(false);
  const [tab, setTab] = useState<"cards" | "settings">("cards");

  // form modal
  const [formVisible, setFormVisible] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<any>(emptyForm);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);

  // settings
  const [waNumber, setWaNumber] = useState("");
  const [storeName, setStoreName] = useState("");
  const [storeNote, setStoreNote] = useState("");
  const [savingSettings, setSavingSettings] = useState(false);

  useEffect(() => {
    (async () => {
      const pw = await getAdminPassword();
      if (pw) {
        try {
          await adminLogin(pw);
          setAuthed(true);
        } catch {
          await clearAdminPassword();
        }
      }
      setChecking(false);
    })();
  }, []);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [c, cat, settings] = await Promise.all([api.getCards(), api.getCategories(), api.getSettings()]);
      setCards(c);
      setCats(cat);
      setWaNumber(settings.whatsapp_number || "");
      setStoreName(settings.store_name || "");
      setStoreNote(settings.store_note || "");
    } catch {
      show("Gagal memuat data", "error");
    } finally {
      setLoading(false);
    }
  }, [show]);

  useEffect(() => {
    if (authed) loadData();
  }, [authed, loadData]);

  const handleLogin = async () => {
    if (!password.trim()) return show("Masukkan kata sandi", "error");
    setLoggingIn(true);
    try {
      await adminLogin(password.trim());
      await setAdminPassword(password.trim());
      setAuthed(true);
    } catch (e: any) {
      show(e.message || "Kata sandi salah", "error");
    } finally {
      setLoggingIn(false);
    }
  };

  const handleLogout = async () => {
    await clearAdminPassword();
    setAuthed(false);
    setPassword("");
  };

  const openAdd = () => {
    setEditingId(null);
    setForm({ ...emptyForm, category: cats[0]?.key || "pokemon" });
    setFormVisible(true);
  };

  const openEdit = (card: Card) => {
    setEditingId(card.id);
    setForm({
      name: card.name,
      category: card.category,
      price: String(card.price),
      element: card.element || "",
      rarity: card.rarity || "",
      stock: String(card.stock),
      description: card.description || "",
      image_path: card.image_path || "",
      image_url: card.image_path ? "" : card.image_url || "",
    });
    setFormVisible(true);
  };

  const pickImage = async () => {
    const perm = await ImagePicker.getMediaLibraryPermissionsAsync();
    let status = perm.status;
    if (status !== "granted") {
      if (!perm.canAskAgain) {
        show("Izin galeri diblokir. Buka Pengaturan untuk mengizinkan.", "error");
        Linking.openSettings();
        return;
      }
      const req = await ImagePicker.requestMediaLibraryPermissionsAsync();
      status = req.status;
      if (status !== "granted") {
        show("Butuh izin galeri untuk memilih gambar", "error");
        return;
      }
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      quality: 0.7,
      allowsEditing: true,
    });
    if (result.canceled || !result.assets?.length) return;
    const asset = result.assets[0];
    setUploading(true);
    try {
      const name = asset.fileName || `card-${Date.now()}.jpg`;
      const type = asset.mimeType || "image/jpeg";
      const res = await adminApi.uploadImage(asset.uri, name, type);
      setForm((f: any) => ({ ...f, image_path: res.image_path, image_url: "" }));
      show("Gambar berhasil diunggah", "success");
    } catch (e: any) {
      show(e.message || "Upload gagal", "error");
    } finally {
      setUploading(false);
    }
  };

  const saveCard = async () => {
    if (!form.name.trim()) return show("Nama kartu wajib diisi", "error");
    if (!form.price || isNaN(Number(form.price))) return show("Harga tidak valid", "error");
    setSaving(true);
    const payload = {
      name: form.name.trim(),
      category: form.category,
      price: Number(form.price),
      element: form.element.trim(),
      rarity: form.rarity.trim(),
      stock: Number(form.stock) || 0,
      description: form.description.trim(),
      image_path: form.image_path || null,
      image_url: form.image_path ? null : form.image_url.trim() || null,
    };
    try {
      if (editingId) {
        await adminApi.updateCard(editingId, payload);
        show("Kartu diperbarui", "success");
      } else {
        await adminApi.createCard(payload);
        show("Kartu ditambahkan", "success");
      }
      setFormVisible(false);
      loadData();
    } catch (e: any) {
      show(e.message || "Gagal menyimpan", "error");
    } finally {
      setSaving(false);
    }
  };

  const deleteCard = async (card: Card) => {
    try {
      await adminApi.deleteCard(card.id);
      setCards((prev) => prev.filter((c) => c.id !== card.id));
      show("Kartu dihapus", "success");
    } catch (e: any) {
      show(e.message || "Gagal menghapus", "error");
    }
  };

  const saveSettings = async () => {
    if (!waNumber.trim()) return show("Nomor WhatsApp wajib diisi", "error");
    setSavingSettings(true);
    try {
      await adminApi.updateSettings({
        whatsapp_number: waNumber.trim(),
        store_name: storeName.trim() || "G Pokeshop",
        store_note: storeNote.trim(),
      });
      show("Pengaturan disimpan", "success");
    } catch (e: any) {
      show(e.message || "Gagal menyimpan", "error");
    } finally {
      setSavingSettings(false);
    }
  };

  // ---------- Render ----------
  if (checking) {
    return (
      <View style={[styles.container, styles.center]}>
        <ActivityIndicator size="large" color={colors.brand} />
      </View>
    );
  }

  if (!authed) {
    return (
      <View style={styles.container} testID="admin-login-screen">
        <StatusBar style="dark" />
        <View style={[styles.header, { paddingTop: insets.top + spacing.sm }]}>
          <Pressable testID="back-button" style={styles.iconBtn} onPress={() => router.back()}>
            <Ionicons name="chevron-back" size={24} color={colors.onSurface} />
          </Pressable>
          <Text style={styles.headerTitle}>Admin</Text>
          <View style={{ width: 44 }} />
        </View>
        <KeyboardAwareScrollView contentContainerStyle={styles.loginWrap} bottomOffset={40}>
          <View style={styles.lockCircle}>
            <Ionicons name="lock-closed" size={40} color={colors.brand} />
          </View>
          <Text style={styles.loginTitle}>Masuk Admin</Text>
          <Text style={styles.loginSub}>Kelola kartu, kategori & nomor WhatsApp toko.</Text>
          <TextInput
            testID="admin-password-input"
            style={styles.input}
            value={password}
            onChangeText={setPassword}
            placeholder="Kata sandi admin"
            placeholderTextColor={colors.muted}
            secureTextEntry
            autoCapitalize="none"
          />
          <Pressable
            testID="admin-login-button"
            disabled={loggingIn}
            style={({ pressed }) => [styles.loginBtn, pressed && styles.pressed, loggingIn && { opacity: 0.7 }]}
            onPress={handleLogin}
          >
            {loggingIn ? <ActivityIndicator color="#fff" /> : <Text style={styles.loginBtnText}>Masuk</Text>}
          </Pressable>
        </KeyboardAwareScrollView>
      </View>
    );
  }

  return (
    <View style={styles.container} testID="admin-screen">
      <StatusBar style="dark" />
      <View style={[styles.header, { paddingTop: insets.top + spacing.sm }]}>
        <Pressable testID="back-button" style={styles.iconBtn} onPress={() => router.back()}>
          <Ionicons name="chevron-back" size={24} color={colors.onSurface} />
        </Pressable>
        <Text style={styles.headerTitle}>Panel Admin</Text>
        <Pressable testID="logout-button" style={styles.iconBtn} onPress={handleLogout}>
          <Ionicons name="log-out-outline" size={22} color={colors.error} />
        </Pressable>
      </View>

      {/* Tabs */}
      <View style={styles.tabRow}>
        <Pressable testID="tab-cards" style={[styles.tab, tab === "cards" && styles.tabActive]} onPress={() => setTab("cards")}>
          <Text style={[styles.tabText, tab === "cards" && styles.tabTextActive]}>Kartu</Text>
        </Pressable>
        <Pressable testID="tab-settings" style={[styles.tab, tab === "settings" && styles.tabActive]} onPress={() => setTab("settings")}>
          <Text style={[styles.tabText, tab === "settings" && styles.tabTextActive]}>Pengaturan</Text>
        </Pressable>
      </View>

      {tab === "cards" ? (
        loading ? (
          <View style={styles.center}>
            <ActivityIndicator size="large" color={colors.brand} />
          </View>
        ) : (
          <FlatList
            data={cards}
            keyExtractor={(i) => i.id}
            contentContainerStyle={styles.list}
            showsVerticalScrollIndicator={false}
            renderItem={({ item }) => (
              <View style={styles.adminCard} testID={`admin-card-${item.id}`}>
                <View style={styles.adminThumb}>
                  {(item.image_url || item.image_path) ? (
                    <Image source={{ uri: imageUrl(item.image_url || `/api/files/${item.image_path}`) }} style={styles.adminThumbImg} contentFit="cover" />
                  ) : (
                    <Ionicons name="image" size={22} color={colors.brand} />
                  )}
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.adminName} numberOfLines={1}>{item.name}</Text>
                  <Text style={styles.adminMeta}>{item.category} · stok {item.stock}</Text>
                  <Text style={styles.adminPrice}>{formatRupiah(item.price)}</Text>
                </View>
                <Pressable testID={`edit-card-${item.id}`} style={styles.editBtn} onPress={() => openEdit(item)}>
                  <Ionicons name="create-outline" size={20} color={colors.onSurface} />
                </Pressable>
                <Pressable testID={`delete-card-${item.id}`} style={styles.deleteBtn} onPress={() => deleteCard(item)}>
                  <Ionicons name="trash-outline" size={20} color={colors.error} />
                </Pressable>
              </View>
            )}
            ListEmptyComponent={
              <View style={styles.center}>
                <Ionicons name="albums-outline" size={44} color={colors.muted} />
                <Text style={styles.emptyText}>Belum ada kartu. Tambah kartu pertamamu!</Text>
              </View>
            }
          />
        )
      ) : (
        <KeyboardAwareScrollView contentContainerStyle={styles.list} bottomOffset={40} showsVerticalScrollIndicator={false}>
          <View style={styles.settingsCard}>
            <FormField label="Nomor WhatsApp Toko" testID="settings-wa" value={waNumber} onChangeText={setWaNumber} placeholder="081220587100" keyboardType="phone-pad" />
            <Text style={styles.hint}>Pesanan pembeli akan dikirim ke nomor ini.</Text>
            <FormField label="Nama Toko" testID="settings-name" value={storeName} onChangeText={setStoreName} placeholder="G Pokeshop" />
            <FormField label="Catatan Toko" testID="settings-note" value={storeNote} onChangeText={setStoreNote} placeholder="Pesan sambutan" multiline />
            <Pressable testID="save-settings-button" disabled={savingSettings} style={({ pressed }) => [styles.saveBtn, pressed && styles.pressed, savingSettings && { opacity: 0.7 }]} onPress={saveSettings}>
              {savingSettings ? <ActivityIndicator color="#fff" /> : <Text style={styles.saveBtnText}>Simpan Pengaturan</Text>}
            </Pressable>
          </View>
        </KeyboardAwareScrollView>
      )}

      {tab === "cards" && (
        <Pressable testID="add-card-fab" style={[styles.fab, { bottom: insets.bottom + spacing.lg }]} onPress={openAdd}>
          <Ionicons name="add" size={28} color="#fff" />
        </Pressable>
      )}

      {/* Add/Edit modal */}
      <Modal visible={formVisible} animationType="slide" transparent onRequestClose={() => setFormVisible(false)}>
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalSheet, { paddingBottom: insets.bottom + spacing.md }]}>
            <View style={styles.modalHandle} />
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>{editingId ? "Edit Kartu" : "Tambah Kartu"}</Text>
              <Pressable testID="close-form-button" onPress={() => setFormVisible(false)}>
                <Ionicons name="close" size={26} color={colors.onSurface} />
              </Pressable>
            </View>
            <KeyboardAwareScrollView bottomOffset={20} showsVerticalScrollIndicator={false} contentContainerStyle={{ gap: spacing.md, paddingBottom: spacing.lg }}>
              {/* image */}
              <Pressable testID="pick-image-button" style={styles.imagePicker} onPress={pickImage} disabled={uploading}>
                {uploading ? (
                  <ActivityIndicator color={colors.brand} />
                ) : form.image_path || form.image_url ? (
                  <Image source={{ uri: imageUrl(form.image_path ? `/api/files/${form.image_path}` : form.image_url) }} style={styles.pickedImage} contentFit="cover" />
                ) : (
                  <View style={styles.imagePlaceholder}>
                    <Ionicons name="cloud-upload-outline" size={32} color={colors.brand} />
                    <Text style={styles.imagePlaceholderText}>Unggah gambar kartu</Text>
                  </View>
                )}
              </Pressable>

              <FormField label="Nama Kartu" testID="form-name" value={form.name} onChangeText={(t) => setForm((f: any) => ({ ...f, name: t }))} placeholder="Contoh: Charizard" />

              {/* category chips */}
              <Text style={styles.label}>Kategori</Text>
              <View style={styles.chipRow}>
                {cats.map((c) => (
                  <Pressable
                    key={c.key}
                    testID={`form-cat-${c.key}`}
                    style={[styles.chip, form.category === c.key && styles.chipActive]}
                    onPress={() => setForm((f: any) => ({ ...f, category: c.key }))}
                  >
                    <Text style={[styles.chipText, form.category === c.key && styles.chipTextActive]}>{c.name}</Text>
                  </Pressable>
                ))}
              </View>

              <View style={styles.row2}>
                <View style={{ flex: 1 }}>
                  <FormField label="Harga (Rp)" testID="form-price" value={form.price} onChangeText={(t) => setForm((f: any) => ({ ...f, price: t.replace(/[^0-9]/g, "") }))} placeholder="120000" keyboardType="number-pad" />
                </View>
                <View style={{ flex: 1 }}>
                  <FormField label="Stok" testID="form-stock" value={form.stock} onChangeText={(t) => setForm((f: any) => ({ ...f, stock: t.replace(/[^0-9]/g, "") }))} placeholder="1" keyboardType="number-pad" />
                </View>
              </View>

              <View style={styles.row2}>
                <View style={{ flex: 1 }}>
                  <FormField label="Elemen" testID="form-element" value={form.element} onChangeText={(t) => setForm((f: any) => ({ ...f, element: t }))} placeholder="Fire / Water" />
                </View>
                <View style={{ flex: 1 }}>
                  <FormField label="Rarity" testID="form-rarity" value={form.rarity} onChangeText={(t) => setForm((f: any) => ({ ...f, rarity: t }))} placeholder="Rare Holo" />
                </View>
              </View>

              <FormField label="Deskripsi" testID="form-description" value={form.description} onChangeText={(t) => setForm((f: any) => ({ ...f, description: t }))} placeholder="Tulisan/detail kartu" multiline />

              <Pressable testID="save-card-button" disabled={saving} style={({ pressed }) => [styles.saveBtn, pressed && styles.pressed, saving && { opacity: 0.7 }]} onPress={saveCard}>
                {saving ? <ActivityIndicator color="#fff" /> : <Text style={styles.saveBtnText}>{editingId ? "Simpan Perubahan" : "Tambah Kartu"}</Text>}
              </Pressable>
            </KeyboardAwareScrollView>
          </View>
        </View>
      </Modal>
    </View>
  );
}

function FormField({ label, testID, value, onChangeText, placeholder, keyboardType, multiline }: any) {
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
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.surface },
  center: { flex: 1, alignItems: "center", justifyContent: "center", padding: spacing["3xl"], gap: spacing.md, minHeight: 300 },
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
  iconBtn: { width: 44, height: 44, borderRadius: radius.md, alignItems: "center", justifyContent: "center", backgroundColor: colors.surfaceSecondary },
  loginWrap: { padding: spacing.xl, alignItems: "center", gap: spacing.md, flexGrow: 1, justifyContent: "center" },
  lockCircle: { width: 90, height: 90, borderRadius: 45, backgroundColor: colors.surfaceTertiary, alignItems: "center", justifyContent: "center", marginBottom: spacing.sm },
  loginTitle: { fontFamily: fonts.displayBold, fontSize: 24, color: colors.onSurface },
  loginSub: { fontFamily: fonts.regular, fontSize: 14, color: colors.muted, textAlign: "center", marginBottom: spacing.md },
  loginBtn: { width: "100%", backgroundColor: colors.brand, paddingVertical: spacing.lg, borderRadius: radius.pill, alignItems: "center", ...shadow.card },
  loginBtnText: { color: "#fff", fontFamily: fonts.displaySemi, fontSize: 17 },
  pressed: { transform: [{ scale: 0.98 }] },
  tabRow: { flexDirection: "row", padding: spacing.md, gap: spacing.sm },
  tab: { flex: 1, paddingVertical: spacing.md, borderRadius: radius.pill, alignItems: "center", backgroundColor: colors.surfaceSecondary, borderWidth: 1, borderColor: colors.border },
  tabActive: { backgroundColor: colors.surfaceInverse, borderColor: colors.surfaceInverse },
  tabText: { fontFamily: fonts.semibold, fontSize: 14, color: colors.muted },
  tabTextActive: { color: "#fff" },
  list: { padding: spacing.lg, gap: spacing.md, paddingBottom: 120 },
  adminCard: { flexDirection: "row", alignItems: "center", gap: spacing.md, backgroundColor: colors.surfaceSecondary, borderRadius: radius.lg, padding: spacing.md, ...shadow.soft },
  adminThumb: { width: 56, height: 56, borderRadius: radius.md, backgroundColor: colors.surfaceTertiary, alignItems: "center", justifyContent: "center", overflow: "hidden" },
  adminThumbImg: { width: "100%", height: "100%" },
  adminName: { fontFamily: fonts.semibold, fontSize: 15, color: colors.onSurface },
  adminMeta: { fontFamily: fonts.regular, fontSize: 12, color: colors.muted, marginTop: 2 },
  adminPrice: { fontFamily: fonts.displaySemi, fontSize: 14, color: colors.brand, marginTop: 2 },
  editBtn: { width: 40, height: 40, borderRadius: radius.md, alignItems: "center", justifyContent: "center", backgroundColor: colors.surfaceTertiary },
  deleteBtn: { width: 40, height: 40, borderRadius: radius.md, alignItems: "center", justifyContent: "center", backgroundColor: "#FDECEA" },
  emptyText: { fontFamily: fonts.medium, fontSize: 15, color: colors.muted, textAlign: "center" },
  fab: { position: "absolute", right: spacing.lg, width: 60, height: 60, borderRadius: 30, backgroundColor: colors.brand, alignItems: "center", justifyContent: "center", ...shadow.card },
  settingsCard: { backgroundColor: colors.surfaceSecondary, borderRadius: radius.lg, padding: spacing.lg, gap: spacing.md, ...shadow.soft },
  hint: { fontFamily: fonts.regular, fontSize: 12, color: colors.muted, marginTop: -spacing.xs },
  field: { gap: spacing.xs },
  label: { fontFamily: fonts.semibold, fontSize: 13, color: colors.onSurface },
  input: { backgroundColor: colors.surface, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, paddingHorizontal: spacing.md, paddingVertical: spacing.md, fontFamily: fonts.regular, fontSize: 15, color: colors.onSurface },
  inputMultiline: { minHeight: 72, textAlignVertical: "top" },
  saveBtn: { backgroundColor: colors.brand, paddingVertical: spacing.lg, borderRadius: radius.pill, alignItems: "center", marginTop: spacing.sm, ...shadow.card },
  saveBtnText: { color: "#fff", fontFamily: fonts.displaySemi, fontSize: 16 },
  modalBackdrop: { flex: 1, backgroundColor: "rgba(0,0,0,0.4)", justifyContent: "flex-end" },
  modalSheet: { backgroundColor: colors.surface, borderTopLeftRadius: radius.lg, borderTopRightRadius: radius.lg, padding: spacing.lg, maxHeight: "92%" },
  modalHandle: { width: 40, height: 4, borderRadius: 2, backgroundColor: colors.border, alignSelf: "center", marginBottom: spacing.md },
  modalHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: spacing.md },
  modalTitle: { fontFamily: fonts.displayBold, fontSize: 20, color: colors.onSurface },
  imagePicker: { height: 180, borderRadius: radius.lg, backgroundColor: colors.surfaceTertiary, borderWidth: 2, borderColor: colors.brandTertiary, borderStyle: "dashed", alignItems: "center", justifyContent: "center", overflow: "hidden" },
  pickedImage: { width: "100%", height: "100%" },
  imagePlaceholder: { alignItems: "center", gap: spacing.sm },
  imagePlaceholderText: { fontFamily: fonts.medium, fontSize: 14, color: colors.brand },
  chipRow: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
  chip: { paddingHorizontal: spacing.lg, height: 40, justifyContent: "center", borderRadius: radius.pill, backgroundColor: colors.surfaceSecondary, borderWidth: 1, borderColor: colors.border },
  chipActive: { backgroundColor: colors.brand, borderColor: colors.brand },
  chipText: { fontFamily: fonts.semibold, fontSize: 13, color: colors.onSurface },
  chipTextActive: { color: "#fff" },
  row2: { flexDirection: "row", gap: spacing.md },
});
