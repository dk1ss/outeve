export const Colors = {
  background: "#0a0a0a",
  surface: "#111111",
  surfaceRaised: "#1a1a1a",
  border: "#1f1f1f",
  borderStrong: "#2a2a2a",
  text: "#ffffff",
  textMuted: "#888888",
  textFaint: "#555555",
  textSubtle: "#666666",
  inactive: "#333333",
  error: "#ff4444",
  success: "#22c55e",
  successBg: "rgba(34,197,94,0.15)",
  genreElectronic: "#7c3aed",
  genreHipHop: "#dc2626",
  genrePop: "#db2877",
  genreDefault: "#2563eb",
} as const;

export const Spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
} as const;

export const Radius = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  full: 50,
} as const;

export const Typography = {
  sizes: {
    xs: 11,
    sm: 13,
    md: 15,
    lg: 17,
    xl: 20,
    xxl: 24,
    xxxl: 32,
  },
  weights: {
    regular: "400" as const,
    medium: "500" as const,
    semibold: "600" as const,
    bold: "700" as const,
  },
} as const;
