// Cores, temas e estilos compartilhados.
export const INK = "var(--c-ink, #20281F)";
export const PAPER = "var(--c-paper, #F5F4EF)";
export const SURFACE = "var(--c-surface, #FFFFFF)";
export const COUPLE = "var(--c-couple, #6B3FCA)"; 
export const INCOME = "var(--c-income, #3F7D5C)";
export const EXPENSE = "var(--c-expense, #A6432E)";
export const CARD_BLUE = "var(--c-cardblue, #3B5A73)";
export const MUTED = "var(--c-muted, #7A7A6F)";
export const BORDER = "var(--c-border, #E4E1D6)";
export const BORDER_SOFT = "var(--c-border-soft, #D8D5C8)";
export const INCOME_BG = "var(--c-income-bg, #E8F1EB)";
export const EXPENSE_BG = "var(--c-expense-bg, #F5E7E2)";
export const PANEL = "var(--c-panel, #F0EEE5)";
export const ALERT_BG = "var(--c-alert-bg, #FBF1EC)";
export const ALERT_BORDER = "var(--c-alert-border, #E6C9C0)";
export const MUTED_PANEL = "var(--c-muted-panel, #E9E5D6)";
export const FELIPE = "var(--c-felipe, #1D5FE0)";
export const SARA = "var(--c-sara, #9B1FC7)";
export const OTHER = "var(--c-other, #C62828)";

export const PAPER_TINT = `color-mix(in srgb, ${COUPLE} 3%, ${PAPER})`;
export const SURFACE_TINT = `color-mix(in srgb, ${COUPLE} 2%, ${SURFACE})`;
export const PANEL_TINT = `color-mix(in srgb, ${COUPLE} 7%, ${PANEL})`;

export const THEMES = {
  light: {
    "--c-ink": "#1E251D", "--c-paper": "#F8F7F2", "--c-surface": "#FFFFFF",
    "--c-couple": "#6B3FCA", "--c-couple-grad": "linear-gradient(135deg, #1D5FE0, #9B1FC7)",
    "--c-income": "#2F6B4C", "--c-expense": "#9C3A27", "--c-cardblue": "#35526A",
    "--c-muted": "#6E6E63", "--c-border": "#E2DFD2", "--c-border-soft": "#D1CEC0",
    "--c-income-bg": "#E5EFEB", "--c-expense-bg": "#F5E4E0", "--c-panel": "#EEECE1",
    "--c-alert-bg": "#FCEFEB", "--c-alert-border": "#E4C5BC", "--c-muted-panel": "#E5E1D0",
    "--c-felipe": "#1D5FE0", "--c-sara": "#9B1FC7", "--c-other": "#C62828",
    "--c-warn": "#8A5A00",
  },
  dark: {
    "--c-ink": "#F0EDE2", "--c-paper": "#12140F", "--c-surface": "#1B1D15",
    "--c-couple": "#A370F2", "--c-couple-grad": "linear-gradient(135deg, #4C8DFF, #D64CF0)",
    "--c-income": "#56B680", "--c-expense": "#E0755C", "--c-cardblue": "#72A4D1",
    "--c-muted": "#A3A293", "--c-border": "#2E3125", "--c-border-soft": "#3A3D2F",
    "--c-income-bg": "#19281F", "--c-expense-bg": "#33221C", "--c-panel": "#20231A",
    "--c-alert-bg": "#33241D", "--c-alert-border": "#543A2F", "--c-muted-panel": "#26291E",
    "--c-felipe": "#4C8DFF", "--c-sara": "#D64CF0", "--c-other": "#EF5350",
    "--c-warn": "#E8A93A",
  },
};

export function profileColor(data, profileKey) {
  if (!data || !data.profiles) return COUPLE;
  const idx = data.profiles.findIndex((p) => p.key === profileKey);
  if (idx === 0) return FELIPE;
  if (idx === 1) return SARA;
  if (profileKey === "p3") return OTHER;
  return COUPLE;
}


export const inputCls = "w-full border rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-2 transition-all duration-200 shadow-sm";
export const inputStyle = { borderColor: BORDER_SOFT, backgroundColor: SURFACE, color: INK, "--tw-ring-color": `${COUPLE}55` };
