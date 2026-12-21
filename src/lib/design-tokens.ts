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
    primaryBackground: "#FFF9F5",
    mainForeground: "#493333",
    secondaryBackground: "#FFFCFA",
    sidebarBlush: "#FCE8EB",
    primaryAccent: "#E87591",
    secondaryText: "#7C6062",
    border: "#F3DCE0",
    mutedSurface: "#FDF0EE",
  },
  dark: {
    primaryBackground: "#1A1214",
    mainForeground: "#FAEEEF",
    secondaryBackground: "#241A1C",
    sidebarDark: "#201618",
    primaryAccent: "#E87591",
    secondaryText: "#C4A7AB",
    border: "#3A2A2E",
    mutedSurface: "#2B1F22",
  },
  status: {
    green: {
      fg: "#216140",
      bg: "#EFF7F1",
      border: "#CDE3D4",
      label: "Matched / Verified / Offer",
    },
    amber: {
      fg: "#8C5917",
      bg: "#FDF3E7",
      border: "#ECD6B7",
      label: "Pending / AI-Extracted / Follow-up",
    },
    red: {
      fg: "#A6353B",
      bg: "#FCEEEF",
      border: "#F0C6CA",
      label: "Error / Rejected",
    },
  },
} as const;
