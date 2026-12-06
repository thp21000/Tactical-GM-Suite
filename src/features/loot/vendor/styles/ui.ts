export const colors = {
  pageBg: "var(--tgm-obr-bg,#111214)",
  panelBg: "var(--tgm-ui-glass-strong,var(--tgm-obr-surface))",
  cardBg: "var(--tgm-ui-glass-soft,var(--tgm-obr-surface))",
  cardBgAlt: "var(--tgm-obr-overlay,#22262d)",
  border: "var(--tgm-obr-border,#343a46)",
  borderSoft: "var(--tgm-obr-border,#2a2f38)",
  text: "var(--tgm-obr-text,#f3f4f6)",
  textSoft: "var(--tgm-obr-text-muted,#c7cbd3)",
  textMuted: "var(--tgm-obr-text-muted,#9aa3af)",
  primary: "var(--tgm-obr-accent,#2563eb)",
  primaryHover: "color-mix(in srgb,var(--tgm-obr-accent) 88%,var(--tgm-obr-text) 12%)",
  primaryContrast: "var(--tgm-obr-accent-contrast,#fff)",
  success: "var(--tgm-success)",
  successHover: "var(--tgm-ui-success-soft)",
  danger: "var(--tgm-danger)",
  dangerHover: "var(--tgm-ui-danger-soft)",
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
  card: "none",
  modal: "0 18px 48px rgba(0, 0, 0, 0.38)",
  glowSuccess: "0 0 14px rgba(22, 163, 74, 0.35)",
};

export const layout = {
  page: {
    padding: "0",
    fontFamily:
      'Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
    maxWidth: "1200px",
    margin: "0 auto",
    color: colors.text,
    background: "transparent",
    minHeight: 0,
    boxSizing: "border-box" as const,
  },

  topBar: {
    display: "flex",
    gap: "6px",
    flexWrap: "wrap" as const,
    marginBottom: "0",
  },

  toolbarCard: {
    display: "flex",
    gap: "8px",
    flexWrap: "wrap" as const,
    alignItems: "end",
    marginBottom: "0",
    padding: "10px",
    border: `1px solid ${colors.borderSoft}`,
    borderRadius: radius.lg,
    background: colors.panelBg,
    boxShadow: shadows.card,
  },

  card: {
    border: `1px solid ${colors.border}`,
    borderRadius: radius.lg,
    padding: "10px",
    background: colors.cardBg,
    boxShadow: shadows.card,
  },

  sectionCard: {
    border: `1px solid ${colors.borderSoft}`,
    borderRadius: radius.md,
    padding: "8px",
    background: colors.cardBg,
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
    margin: 0,
    textAlign: "left" as const,
    fontSize: "21px",
    fontWeight: 700,
    lineHeight: 1.2,
    letterSpacing: "-.03em",
  },

  pageSubtitle: {
    margin: 0,
    textAlign: "left" as const,
    fontSize: "11px",
    lineHeight: 1.45,
    color: colors.textMuted,
  },

  cardTitle: {
    margin: 0,
    textAlign: "left" as const,
    fontSize: "14px",
    fontWeight: 650,
    lineHeight: 1.3,
  },

  label: {
    display: "block",
    marginBottom: "4px",
    fontSize: "11px",
    color: colors.textSoft,
    fontWeight: 500,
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
    font: "inherit",
    fontSize: "12px",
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
    font: "inherit",
    fontSize: "12px",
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
    font: "inherit",
    fontSize: "12px",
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
    border: "1px solid color-mix(in srgb,var(--tgm-danger) 42%,transparent)",
    background: "var(--tgm-ui-danger-soft)",
    color: colors.danger,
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
    minWidth: "34px",
    width: "34px",
    height: "34px",
    padding: 0,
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
    minHeight: "34px",
    padding: "7px 10px",
    borderRadius: radius.md,
    border: "1px solid transparent",
    background: colors.primary,
    color: colors.primaryContrast,
    fontSize: "12px",
    fontWeight: 650,
    gap: "6px",
    cursor: "pointer",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    boxShadow: "none",
  },
};