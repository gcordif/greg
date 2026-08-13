export const colors = {
  surface: "#FAF8F5",
  onSurface: "#1A1A1A",
  surfaceSecondary: "#FFFFFF",
  onSurfaceSecondary: "#1A1A1A",
  surfaceTertiary: "#FFEFE5",
  onSurfaceTertiary: "#FF5722",
  surfaceInverse: "#212121",
  onSurfaceInverse: "#FFFFFF",
  brand: "#FF5722",
  brandPrimary: "#FF5722",
  onBrandPrimary: "#FFFFFF",
  brandSecondary: "#FFC107",
  onBrandSecondary: "#212121",
  brandTertiary: "#FFEFE5",
  onBrandTertiary: "#FF5722",
  success: "#4CAF50",
  onSuccess: "#FFFFFF",
  warning: "#FFC107",
  error: "#E53935",
  onError: "#FFFFFF",
  info: "#00BCD4",
  border: "#E0E0E0",
  borderStrong: "#BDBDBD",
  divider: "#EEEEEE",
  muted: "#8A8A8A",
};

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  "2xl": 32,
  "3xl": 48,
};

export const radius = {
  sm: 6,
  md: 12,
  lg: 20,
  pill: 999,
};

export const fonts = {
  displayBold: "Fredoka-Bold",
  displaySemi: "Fredoka-SemiBold",
  regular: "Figtree-Regular",
  medium: "Figtree-Medium",
  semibold: "Figtree-SemiBold",
};

export const shadow = {
  card: {
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.12,
    shadowRadius: 12,
    elevation: 4,
  },
  soft: {
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 6,
    elevation: 2,
  },
};

export function formatRupiah(value: number): string {
  return "Rp " + Math.round(value).toLocaleString("id-ID");
}
