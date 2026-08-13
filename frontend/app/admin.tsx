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
  ScrollView,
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
type Category = { id: string; key: string; name: string; image_url?: string };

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
  const [orders, setOrders] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [tab, setTab] = useState<"cards" | "orders" | "categories" | "settings">("cards");

  // category add
  const [newCatName, setNewCatName] = useState("");
  const [newCatImagePath, setNewCatImagePath] = useState("");
  const [catUploading, setCatUploading] = useState(false);
  const [addingCat, setAddingCat] = useState(false);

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
      const [c, cat, settings, ords] = await Promise.all([
        api.getCards(),
        api.getCategories(),
        api.getSettings(),
        adminApi.getOrders(),
      ]);
      setCards(c);
      setCats(cat);
      setOrders(ords);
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

  // ---- Categories ----
  const slugify = (s: string) =>
    s.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "") || `cat-${Date.now()}`;

  const pickCategoryImage = async () => {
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
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"], quality: 0.7, allowsEditing: true });
    if (result.canceled || !result.assets?.length) return;
    const asset = result.assets[0];
    setCatUploading(true);
    try {
      const res = await adminApi.uploadImage(asset.uri, asset.fileName || `cat-${Date.now()}.jpg`, asset.mimeType || "image/jpeg");
      setNewCatImagePath(res.image_path);
      show("Gambar kategori diunggah", "success");
    } catch (e: any) {
      show(e.message || "Upload gagal", "error");
    } finally {
      setCatUploading(false);
    }
  };

  const addCategory = async () => {
    if (!newCatName.trim()) return show("Nama kategori wajib diisi", "error");
    setAddingCat(true);
    try {
      await adminApi.createCategory({
        key: slugify(newCatName),
        name: newCatName.trim(),
        image_url: newCatImagePath ? `/api/files/${newCatImagePath}` : null,
        order: cats.length + 1,
      });
      setNewCatName("");
      setNewCatImagePath("");
      show("Kategori ditambahkan", "success");
      loadData();
    } catch (e: any) {
      show(e.message || "Gagal menambah kategori", "error");
    } finally {
      setAddingCat(false);
    }
  };

  const removeCategory = async (cat: Category) => {
    try {
      await adminApi.deleteCategory(cat.id);
      setCats((prev) => prev.filter((c) => c.id !== cat.id));
      show("Kategori dihapus", "success");
    } catch (e: any) {
      show(e.message || "Gagal menghapus", "error");
    }
  };

  // ---- Order status ----
  const ORDER_FLOW = ["pending", "dikirim", "selesai"];
  const STATUS_LABEL: Record<string, string> = { pending: "Pending", dikirim: "Dikirim", selesai: "Selesai" };
  const STATUS_COLOR: Record<string, string> = { pending: colors.warning, dikirim: colors.info, selesai: colors.success };

  const advanceStatus = async (order: any) => {
    const current = order.status || "pending";
    const idx = ORDER_FLOW.indexOf(current);
    const next = ORDER_FLOW[(idx + 1) % ORDER_FLOW.length];
    // optimistic
    setOrders((prev) => prev.map((o) => (o.id === order.id ? { ...o, status: next } : o)));
    try {
      await adminApi.updateOrderStatus(order.id, next);
      show(`Status: ${STATUS_LABEL[next]}`, "success");
    } catch (e: any) {
      setOrders((prev) => prev.map((o) => (o.id === order.id ? { ...o, status: current } : o)));
      show(e.message || "Gagal ubah status", "error");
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
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.tabScroll}
        contentContainerStyle={styles.tabRow}
      >
        {[
          { key: "cards", label: "Kartu" },
          { key: "orders", label: "Pesanan" },
          { key: "categories", label: "Kategori" },
          { key: "settings", label: "Setelan" },
        ].map((t) => (
          <Pressable
            key={t.key}
            testID={`tab-${t.key}`}
            style={[styles.tab, tab === t.key && styles.tabActive]}
            onPress={() => setTab(t.key as any)}
          >
            <Text style={[styles.tabText, tab === t.key && styles.tabTextActive]}>{t.label}</Text>
          </Pressable>
        ))}
      </ScrollView>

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
      ) : tab === "orders" ? (
        loading ? (
          <View style={styles.center}>
            <ActivityIndicator size="large" color={colors.brand} />
          </View>
        ) : (
          <FlatList
            data={orders}
            keyExtractor={(i) => i.id}
            contentContainerStyle={styles.list}
            showsVerticalScrollIndicator={false}
            renderItem={({ item }) => (
              <View style={styles.orderCard} testID={`order-${item.id}`}>
                <View style={styles.orderTop}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.orderName}>{item.buyer_name}</Text>
                    <Text style={styles.orderMeta}>{item.buyer_phone}</Text>
                  </View>
                  <Text style={styles.orderTotal}>{formatRupiah(item.total || 0)}</Text>
                </View>
                <View style={styles.orderAddrRow}>
                  <Ionicons name="location-outline" size={14} color={colors.muted} />
                  <Text style={styles.orderAddr}>{item.shipping_address}</Text>
                </View>
                <View style={styles.orderItems}>
                  {(item.items || []).map((it: any, i: number) => (
                    <Text key={i} style={styles.orderItemText}>• {it.name} x{it.quantity}</Text>
                  ))}
                </View>
                {!!item.note && <Text style={styles.orderNote}>Catatan: {item.note}</Text>}
                <View style={styles.orderStatusRow}>
                  <View style={[styles.statusBadge, { backgroundColor: (STATUS_COLOR[item.status] || colors.warning) + "22" }]}>
                    <View style={[styles.statusDot, { backgroundColor: STATUS_COLOR[item.status] || colors.warning }]} />
                    <Text style={[styles.statusText, { color: STATUS_COLOR[item.status] || colors.warning }]}>
                      {STATUS_LABEL[item.status] || "Pending"}
                    </Text>
                  </View>
                  <Pressable testID={`order-status-${item.id}`} style={styles.statusBtn} onPress={() => advanceStatus(item)}>
                    <Ionicons name="sync" size={14} color="#fff" />
                    <Text style={styles.statusBtnText}>Ubah Status</Text>
                  </Pressable>
                </View>
                <Text style={styles.orderDate}>{new Date(item.created_at).toLocaleString("id-ID")}</Text>
              </View>
            )}
            ListEmptyComponent={
              <View style={styles.center}>
                <Ionicons name="receipt-outline" size={44} color={colors.muted} />
                <Text style={styles.emptyText}>Belum ada pesanan masuk.</Text>
              </View>
            }
          />
        )
      ) : tab === "categories" ? (
        <KeyboardAwareScrollView contentContainerStyle={styles.list} bottomOffset={40} showsVerticalScrollIndicator={false}>
          <View style={styles.settingsCard}>
            <Text style={styles.label}>Tambah Kategori Baru</Text>
            <Pressable testID="pick-cat-image" style={styles.catImagePicker} onPress={pickCategoryImage} disabled={catUploading}>
              {catUploading ? (
                <ActivityIndicator color={colors.brand} />
              ) : newCatImagePath ? (
                <Image source={{ uri: imageUrl(`/api/files/${newCatImagePath}`) }} style={styles.pickedImage} contentFit="cover" />
              ) : (
                <View style={styles.imagePlaceholder}>
                  <Ionicons name="image-outline" size={26} color={colors.brand} />
                  <Text style={styles.imagePlaceholderText}>Gambar kategori (opsional)</Text>
                </View>
              )}
            </Pressable>
            <FormField label="Nama Kategori" testID="new-cat-name" value={newCatName} onChangeText={setNewCatName} placeholder="Contoh: Special" />
            <Pressable testID="add-category-button" disabled={addingCat} style={({ pressed }) => [styles.saveBtn, pressed && styles.pressed, addingCat && { opacity: 0.7 }]} onPress={addCategory}>
              {addingCat ? <ActivityIndicator color="#fff" /> : <Text style={styles.saveBtnText}>Tambah Kategori</Text>}
            </Pressable>
          </View>

          <Text style={[styles.label, { marginTop: spacing.md }]}>Kategori Saat Ini</Text>
          {cats.map((cat) => (
            <View key={cat.id} style={styles.catRow} testID={`cat-row-${cat.key}`}>
              <View style={styles.catThumb}>
                {cat.image_url ? (
                  <Image source={{ uri: imageUrl(cat.image_url) }} style={styles.adminThumbImg} contentFit="cover" />
                ) : (
                  <Ionicons name="albums" size={20} color={colors.brand} />
                )}
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.adminName}>{cat.name}</Text>
                <Text style={styles.adminMeta}>{cat.key}</Text>
              </View>
              <Pressable testID={`delete-cat-${cat.key}`} style={styles.deleteBtn} onPress={() => removeCategory(cat)}>
                <Ionicons name="trash-outline" size={20} color={colors.error} />
              </Pressable>
            </View>
          ))}
        </KeyboardAwareScrollView>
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
  tabScroll: { flexGrow: 0, flexShrink: 0 },
  tabRow: { flexDirection: "row", paddingHorizontal: spacing.md, paddingVertical: spacing.md, gap: spacing.sm },
  tab: { flexShrink: 0, paddingHorizontal: spacing.lg, paddingVertical: spacing.md, borderRadius: radius.pill, alignItems: "center", backgroundColor: colors.surfaceSecondary, borderWidth: 1, borderColor: colors.border },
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
  orderCard: { backgroundColor: colors.surfaceSecondary, borderRadius: radius.lg, padding: spacing.lg, gap: spacing.sm, ...shadow.soft },
  orderTop: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  orderName: { fontFamily: fonts.displaySemi, fontSize: 16, color: colors.onSurface },
  orderMeta: { fontFamily: fonts.regular, fontSize: 13, color: colors.muted, marginTop: 2 },
  orderTotal: { fontFamily: fonts.displayBold, fontSize: 17, color: colors.brand },
  orderAddrRow: { flexDirection: "row", alignItems: "flex-start", gap: spacing.xs },
  orderAddr: { flex: 1, fontFamily: fonts.regular, fontSize: 13, color: colors.onSurface, lineHeight: 19 },
  orderItems: { gap: 2, backgroundColor: colors.surfaceTertiary, borderRadius: radius.md, padding: spacing.md },
  orderItemText: { fontFamily: fonts.medium, fontSize: 13, color: colors.onSurface },
  orderNote: { fontFamily: fonts.regular, fontSize: 12, color: colors.muted, fontStyle: "italic" },
  orderStatusRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: spacing.xs },
  statusBadge: { flexDirection: "row", alignItems: "center", gap: spacing.xs, paddingHorizontal: spacing.md, paddingVertical: spacing.xs, borderRadius: radius.pill },
  statusDot: { width: 8, height: 8, borderRadius: 4 },
  statusText: { fontFamily: fonts.semibold, fontSize: 12 },
  statusBtn: { flexDirection: "row", alignItems: "center", gap: spacing.xs, backgroundColor: colors.surfaceInverse, paddingHorizontal: spacing.md, paddingVertical: spacing.sm, borderRadius: radius.pill },
  statusBtnText: { color: "#fff", fontFamily: fonts.semibold, fontSize: 12 },
  orderDate: { fontFamily: fonts.regular, fontSize: 11, color: colors.muted },
  catImagePicker: { height: 120, borderRadius: radius.md, backgroundColor: colors.surfaceTertiary, borderWidth: 2, borderColor: colors.brandTertiary, borderStyle: "dashed", alignItems: "center", justifyContent: "center", overflow: "hidden" },
  catRow: { flexDirection: "row", alignItems: "center", gap: spacing.md, backgroundColor: colors.surfaceSecondary, borderRadius: radius.lg, padding: spacing.md, ...shadow.soft },
  catThumb: { width: 48, height: 48, borderRadius: radius.md, backgroundColor: colors.surfaceTertiary, alignItems: "center", justifyContent: "center", overflow: "hidden" },
});
