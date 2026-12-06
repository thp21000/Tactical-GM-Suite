import type { CSSProperties } from "react";

export const ui = {
  colors: {
    background: "var(--obr-bg-default, #2b2d3f)",
    surface: "var(--obr-bg-paper, #303347)",
    surfaceElevated: "var(--obr-surface-elevated, #343850)",
    surfaceSoft: "var(--obr-surface-soft, #3a3e58)",
    border: "var(--obr-border, rgba(255,255,255,0.14))",
    borderSoft: "var(--obr-border-soft, rgba(255,255,255,0.09))",
    textPrimary: "var(--obr-text-primary, #ffffff)",
    textSecondary: "var(--obr-text-secondary, #d6d8e8)",
    textMuted: "var(--obr-text-muted, #aeb2c8)",
    accent: "var(--obr-primary-main, #8b7cf6)",
    accentSoft: "var(--tgm-obr-overlay-active,#1d4ed8)",
    accentContrast: "var(--tgm-obr-accent-contrast,#000)",
    danger: "var(--tgm-danger,#ef4444)",
    dangerSoft: "var(--tgm-ui-danger-soft,#7f1d1d)",
    success: "var(--tgm-ui-success-soft,#14532d)",
    successText: "var(--tgm-success,#bbf7d0)",
    warning: "var(--tgm-ui-warning-soft,#78350f)",
    warningText: "var(--tgm-warning,#fde68a)"
  },
  radius: { sm: 6, md: 8, lg: 12 },
  spacing: { xs: 4, sm: 8, md: 12, lg: 16 }
};

export const appShellStyle: CSSProperties = {
  width: "100%",
  maxWidth: "none",
  boxSizing: "border-box",
  fontFamily: "Inter, system-ui, sans-serif",
  fontSize: 13,
  background: ui.colors.background,
  color: ui.colors.textPrimary,
  padding: ui.spacing.sm,
  borderRadius: ui.radius.lg,
  overflowX: "hidden",
  display: "flex",
  flexDirection: "column",
  gap: ui.spacing.sm
};

export const titleStyle: CSSProperties = { fontSize: 16, margin: "0 0 6px", fontWeight: 700 };

export const subtitleStyle: CSSProperties = {
  fontSize: 12,
  color: ui.colors.textMuted,
  marginBottom: 8
};

export const tabsGridStyle: CSSProperties = {
  display: "grid",
  gridTemplateColumns: "repeat(auto-fit, minmax(78px, 1fr))",
  gap: 6,
  marginBottom: 10
};

export const tabButtonStyle = (active: boolean): CSSProperties => ({
  border: `1px solid ${active ? ui.colors.accent : ui.colors.border}`,
  borderRadius: ui.radius.sm,
  background: active ? ui.colors.accent : ui.colors.surfaceSoft,
  color: active ? ui.colors.accentContrast : ui.colors.textPrimary,
  padding: "7px 8px",
  fontSize: 12,
  fontWeight: active ? 700 : 500,
  cursor: "pointer"
});
