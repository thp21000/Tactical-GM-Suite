export const colors = {
  pageBg: "var(--tgm-obr-bg,#111214)",
  panelBg: "var(--tgm-obr-surface,#181a1f)",
  cardBg: "var(--tgm-obr-surface,#1d2026)",
  cardBgAlt: "var(--tgm-obr-overlay,#22262d)",
  border: "var(--tgm-obr-border,#343a46)",
  borderSoft: "var(--tgm-obr-border,#2a2f38)",
  text: "var(--tgm-obr-text,#f3f4f6)",
  textSoft: "var(--tgm-obr-text,#c7cbd3)",
  textMuted: "var(--tgm-obr-text-muted,#9aa3af)",
  primary: "var(--tgm-obr-accent,#2563eb)",
  primaryHover: "color-mix(in srgb,var(--tgm-obr-accent) 88%,var(--tgm-obr-text) 12%)",
  primaryContrast: "var(--tgm-obr-accent-contrast,#fff)",
  success: "#16a34a",
  successHover: "#15803d",
  danger: "#dc2626",
  dangerHover: "#b91c1c",
  secondary: "var(--tgm-obr-overlay,#374151)",
  secondaryHover: "var(--tgm-obr-overlay-hover,#4b5563)",
};

export const radius = {
  sm: "var(--tgm-ui-radius-sm,6px)",
  md: "var(--tgm-ui-radius-md,8px)",
  lg: "var(--tgm-ui-radius-lg,10px)",
  pill: "999px",
};

export const shadows = {
  card: "0 8px 22px rgba(0, 0, 0, 0.22)",
  modal: "0 18px 48px rgba(0, 0, 0, 0.38)",
  glowSuccess: "0 0 14px rgba(22, 163, 74, 0.35)",
};

export const layout = {
  page: {
    padding: "20px",
    fontFamily:
      'Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
    maxWidth: "1200px",
    margin: "0 auto",
    color: colors.text,
    background: colors.pageBg,
    minHeight: "100vh",
    boxSizing: "border-box" as const,
  },

  topBar: {
    display: "flex",
    gap: "10px",
    flexWrap: "wrap" as const,
    marginBottom: "18px",
  },

  toolbarCard: {
    display: "flex",
    gap: "12px",
    flexWrap: "wrap" as const,
    alignItems: "center",
    marginBottom: "16px",
    padding: "14px",
    border: `1px solid ${colors.borderSoft}`,
    borderRadius: radius.lg,
    background: colors.panelBg,
    boxShadow: shadows.card,
  },

  card: {
    border: `1px solid ${colors.border}`,
    borderRadius: radius.lg,
    padding: "16px",
    background: colors.cardBg,
    boxShadow: shadows.card,
  },

  sectionCard: {
    border: `1px solid ${colors.borderSoft}`,
    borderRadius: radius.md,
    padding: "12px",
    background: colors.panelBg,
  },

  rowWrap: {
    display: "flex",
    gap: "8px",
    flexWrap: "wrap" as const,
    alignItems: "center",
  },

  centerRow: {
    display: "flex",
    gap: "8px",
    flexWrap: "wrap" as const,
    alignItems: "center",
    justifyContent: "center",
  },
};

export const typography = {
  pageTitle: {
    margin: "0 0 8px 0",
    textAlign: "center" as const,
    fontSize: "2rem",
    fontWeight: 800,
    letterSpacing: "-0.02em",
  },

  pageSubtitle: {
    margin: "0 0 18px 0",
    textAlign: "center" as const,
    color: colors.textMuted,
  },

  cardTitle: {
    margin: "0 0 8px 0",
    textAlign: "center" as const,
    fontSize: "1.2rem",
    fontWeight: 700,
  },

  label: {
    display: "block",
    marginBottom: "6px",
    color: colors.textSoft,
    fontWeight: 600,
  },

  muted: {
    color: colors.textMuted,
  },
};

export const controls = {
  input: {
    width: "100%",
    padding: "var(--tgm-ui-field-padding,6px 8px)",
    minHeight: "var(--tgm-ui-control-height,32px)",
    borderRadius: radius.md,
    border: `1px solid ${colors.border}`,
    background: colors.pageBg,
    color: colors.text,
    boxSizing: "border-box" as const,
    outline: "none",
  },

  textarea: {
    width: "100%",
    padding: "var(--tgm-ui-field-padding,6px 8px)",
    minHeight: "var(--tgm-ui-control-height,32px)",
    borderRadius: radius.md,
    border: `1px solid ${colors.border}`,
    background: colors.pageBg,
    color: colors.text,
    boxSizing: "border-box" as const,
    outline: "none",
    resize: "vertical" as const,
  },

  select: {
    width: "100%",
    padding: "var(--tgm-ui-field-padding,6px 8px)",
    minHeight: "var(--tgm-ui-control-height,32px)",
    borderRadius: radius.md,
    border: `1px solid ${colors.border}`,
    background: colors.pageBg,
    color: colors.text,
    boxSizing: "border-box" as const,
    outline: "none",
  },
};

export const buttons = {
  primary: {
    padding: "var(--tgm-ui-button-padding,7px 10px)",
    minHeight: "var(--tgm-ui-control-height,32px)",
    borderRadius: radius.md,
    border: "none",
    background: colors.primary,
    color: colors.primaryContrast,
    fontWeight: 700,
    cursor: "pointer",
  },

  secondary: {
    padding: "var(--tgm-ui-button-padding,7px 10px)",
    minHeight: "var(--tgm-ui-control-height,32px)",
    borderRadius: radius.md,
    border: `1px solid ${colors.border}`,
    background: colors.secondary,
    color: colors.text,
    fontWeight: 600,
    cursor: "pointer",
  },

  danger: {
    padding: "var(--tgm-ui-button-padding,7px 10px)",
    minHeight: "var(--tgm-ui-control-height,32px)",
    borderRadius: radius.md,
    border: "none",
    background: colors.danger,
    color: "white",
    fontWeight: 700,
    cursor: "pointer",
  },

  ghost: {
    padding: "8px 12px",
    borderRadius: radius.md,
    border: `1px solid ${colors.border}`,
    background: "transparent",
    color: colors.textSoft,
    fontWeight: 600,
    cursor: "pointer",
  },

  icon: {
    minWidth: "40px",
    height: "40px",
    borderRadius: radius.md,
    border: `1px solid ${colors.border}`,
    background: colors.secondary,
    color: colors.text,
    cursor: "pointer",
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    fontSize: "1rem",
  },

  launch: {
    width: "76px",
    height: "76px",
    borderRadius: radius.pill,
    border: `2px solid ${colors.success}`,
    background: colors.success,
    color: "white",
    fontSize: "2rem",
    cursor: "pointer",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    boxShadow: shadows.glowSuccess,
  },
};