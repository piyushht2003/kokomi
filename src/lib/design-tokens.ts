export const KOKOMI_BRAND = {
  name: "KOKOMI",
  wordmark: "kokomi.",
  tagline: "Your next opportunity starts here.",
  description:
    "Discover the right opportunities, connect with recruiters, and move your career forward — all in one place.",
  positioning:
    "An intelligent, approachable AI assistant that makes finding and applying for jobs easier.",
} as const;

export const KOKOMI_PALETTE = {
  light: {
    primaryBackground: "#F7F6F2",
    mainForeground: "#171717",
    secondaryBackground: "#FFFFFF",
    sidebarDark: "#111111",
    secondaryText: "#85837D",
    border: "#E8E6E0",
    mutedSurface: "#EFEEE9",
  },
  dark: {
    primaryBackground: "#111111",
    mainForeground: "#F4F3EE",
    secondaryBackground: "#181817",
    sidebarDark: "#0B0B0A",
    secondaryText: "#98968F",
    border: "#272623",
    mutedSurface: "#201F1D",
  },
  status: {
    green: {
      fg: "#1F5E3B",
      bg: "#ECF4EE",
      border: "#C9DFCF",
      label: "Matched / Verified / Offer",
    },
    amber: {
      fg: "#875812",
      bg: "#F9F2E4",
      border: "#E7D5B0",
      label: "Pending / AI-Extracted / Follow-up",
    },
    red: {
      fg: "#992F2B",
      bg: "#FAECEB",
      border: "#E8C5C2",
      label: "Error / Rejected",
    },
  },
} as const;
