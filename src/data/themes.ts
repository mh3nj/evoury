export type ThemeMode = "dark" | "light";

export interface ThemeColors {
  bg: string;
  surface: string;
  elevated: string;
  border: string;
  border_light: string;
  text: string;
  text_dim: string;
  accent: string;
  accent_fg: string;
  accent_glow: string;
  accent2: string;
  accent2_glow: string;
  logo: string;
  success: string;
  warning: string;
  error: string;
}

export interface StudioTheme {
  id: string;
  name: string;
  family: string;
  mode: ThemeMode;
  colors: ThemeColors;
  custom?: boolean;
}

export const BUILTIN_THEMES: StudioTheme[] = [
  {
    "id": "macos-light",
    "name": "macOS Light",
    "family": "macOS",
    "mode": "light",
    "colors": {
      "bg": "#FFFFFF",
      "surface": "#EFEFF1",
      "elevated": "#F6F6F7",
      "border": "rgba(0, 0, 0, 0.07)",
      "border_light": "rgba(0, 0, 0, 0.12)",
      "text": "#1D1D1F",
      "text_dim": "#6E6E73",
      "accent": "#007AFF",
      "accent_fg": "#FFFFFF",
      "accent_glow": "rgba(0, 122, 255, 0.1)",
      "accent2": "#5AC8FA",
      "accent2_glow": "rgba(90, 200, 250, 0.12)",
      "logo": "#1D1D1F",
      "success": "#28A745",
      "warning": "#D97706",
      "error": "#E53935"
    }
  },
  {
    "id": "macos-dark",
    "name": "macOS Dark",
    "family": "macOS",
    "mode": "dark",
    "colors": {
      "bg": "#1E1E1E",
      "surface": "#262628",
      "elevated": "#2E2E30",
      "border": "rgba(255, 255, 255, 0.08)",
      "border_light": "rgba(255, 255, 255, 0.14)",
      "text": "#F5F5F7",
      "text_dim": "#98989D",
      "accent": "#0A84FF",
      "accent_fg": "#FFFFFF",
      "accent_glow": "rgba(10, 132, 255, 0.16)",
      "accent2": "#64D2FF",
      "accent2_glow": "rgba(100, 210, 255, 0.12)",
      "logo": "#F5F5F7",
      "success": "#30D158",
      "warning": "#FF9F0A",
      "error": "#FF453A"
    }
  },
  {
    "id": "anar-dark",
    "name": "Anar Dark",
    "family": "Anar",
    "mode": "dark",
    "colors": {
      "bg": "#43262b",
      "surface": "#3d2227",
      "elevated": "#46272c",
      "border": "#1d1113",
      "border_light": "#1d1113",
      "text": "#f2e8e9",
      "text_dim": "#c1b2b4",
      "accent": "#ef8093",
      "accent_fg": "#0b121b",
      "accent_glow": "rgba(239, 128, 147, 0.16)",
      "accent2": "#7b9eea",
      "accent2_glow": "rgba(123, 158, 234, 0.14)",
      "logo": "#ef8093",
      "success": "#6ed9b9",
      "warning": "#eee16d",
      "error": "#ea9485"
    }
  },
  {
    "id": "anar-light",
    "name": "Anar Light",
    "family": "Anar",
    "mode": "light",
    "colors": {
      "bg": "#eed9dd",
      "surface": "#eaced3",
      "elevated": "#f1dfe2",
      "border": "#d0939d",
      "border_light": "#d0939d",
      "text": "#17080a",
      "text_dim": "#534345",
      "accent": "#ae1e37",
      "accent_fg": "#f8fafc",
      "accent_glow": "rgba(174, 30, 55, 0.16)",
      "accent2": "#043fbe",
      "accent2_glow": "rgba(4, 63, 190, 0.14)",
      "logo": "#ae1e37",
      "success": "#0a694e",
      "warning": "#6a6008",
      "error": "#b42c14"
    }
  },
  {
    "id": "baran-dark",
    "name": "Baran Dark",
    "family": "Baran",
    "mode": "dark",
    "colors": {
      "bg": "#2e343b",
      "surface": "#292f36",
      "elevated": "#2f363e",
      "border": "#14171a",
      "border_light": "#14171a",
      "text": "#eaedef",
      "text_dim": "#b5b9bd",
      "accent": "#8bbde4",
      "accent_fg": "#0b121b",
      "accent_glow": "rgba(139, 189, 228, 0.16)",
      "accent2": "#87b7de",
      "accent2_glow": "rgba(135, 183, 222, 0.14)",
      "logo": "#8bbde4",
      "success": "#7acda1",
      "warning": "#e0be7b",
      "error": "#df9096"
    }
  },
  {
    "id": "baran-light",
    "name": "Baran Light",
    "family": "Baran",
    "mode": "light",
    "colors": {
      "bg": "#dfe3e9",
      "surface": "#d6dbe2",
      "elevated": "#e4e8ec",
      "border": "#a3b0c0",
      "border_light": "#a3b0c0",
      "text": "#0c0f13",
      "text_dim": "#474a4f",
      "accent": "#265e8a",
      "accent_fg": "#f8fafc",
      "accent_glow": "rgba(38, 94, 138, 0.16)",
      "accent2": "#175f9b",
      "accent2_glow": "rgba(23, 95, 155, 0.14)",
      "logo": "#265e8a",
      "success": "#167341",
      "warning": "#815c12",
      "error": "#b42733"
    }
  },
  {
    "id": "ember-dark",
    "name": "Ember Dark",
    "family": "Ember",
    "mode": "dark",
    "colors": {
      "bg": "#372c27",
      "surface": "#332924",
      "elevated": "#392e29",
      "border": "#1d1714",
      "border_light": "#1d1714",
      "text": "#f2ebe8",
      "text_dim": "#beb6b2",
      "accent": "#d38a73",
      "accent_fg": "#0b121b",
      "accent_glow": "rgba(211, 138, 115, 0.16)",
      "accent2": "#7bb4e0",
      "accent2_glow": "rgba(123, 180, 224, 0.14)",
      "logo": "#d38a73",
      "success": "#6ecf98",
      "warning": "#e5c56c",
      "error": "#e38f82"
    }
  },
  {
    "id": "ember-light",
    "name": "Ember Light",
    "family": "Ember",
    "mode": "light",
    "colors": {
      "bg": "#ede8e5",
      "surface": "#e9e2df",
      "elevated": "#efebe9",
      "border": "#cfc0ba",
      "border_light": "#cfc0ba",
      "text": "#170c08",
      "text_dim": "#534a46",
      "accent": "#994329",
      "accent_fg": "#f8fafc",
      "accent_glow": "rgba(153, 67, 41, 0.16)",
      "accent2": "#1167a9",
      "accent2_glow": "rgba(17, 103, 169, 0.14)",
      "logo": "#994329",
      "success": "#137940",
      "warning": "#846409",
      "error": "#c3331d"
    }
  },
  {
    "id": "firouzeh-dark",
    "name": "Firouzeh Dark",
    "family": "Firouzeh",
    "mode": "dark",
    "colors": {
      "bg": "#284141",
      "surface": "#243b3b",
      "elevated": "#294444",
      "border": "#111d1d",
      "border_light": "#111d1d",
      "text": "#e8f2f2",
      "text_dim": "#b2c0c0",
      "accent": "#ef9180",
      "accent_fg": "#0b121b",
      "accent_glow": "rgba(239, 145, 128, 0.16)",
      "accent2": "#7eb4e7",
      "accent2_glow": "rgba(126, 180, 231, 0.14)",
      "logo": "#ef9180",
      "success": "#71d6a4",
      "warning": "#ebc670",
      "error": "#e8878c"
    }
  },
  {
    "id": "firouzeh-light",
    "name": "Firouzeh Light",
    "family": "Firouzeh",
    "mode": "light",
    "colors": {
      "bg": "#daeeed",
      "surface": "#d0e8e8",
      "elevated": "#dff1f0",
      "border": "#95cecd",
      "border_light": "#95cecd",
      "text": "#081716",
      "text_dim": "#435352",
      "accent": "#b7361f",
      "accent_fg": "#f8fafc",
      "accent_glow": "rgba(183, 54, 31, 0.16)",
      "accent2": "#0864ba",
      "accent2_glow": "rgba(8, 100, 186, 0.14)",
      "logo": "#b7361f",
      "success": "#0c7743",
      "warning": "#866007",
      "error": "#c31821"
    }
  },
  {
    "id": "harbor-dark",
    "name": "Harbor Dark",
    "family": "Harbor",
    "mode": "dark",
    "colors": {
      "bg": "#28323a",
      "surface": "#252f36",
      "elevated": "#2a343c",
      "border": "#14191d",
      "border_light": "#14191d",
      "text": "#e8eef2",
      "text_dim": "#b2b9be",
      "accent": "#7fb9d2",
      "accent_fg": "#0b121b",
      "accent_glow": "rgba(127, 185, 210, 0.16)",
      "accent2": "#7baae0",
      "accent2_glow": "rgba(123, 170, 224, 0.14)",
      "logo": "#7fb9d2",
      "success": "#6ecf9b",
      "warning": "#e5c56c",
      "error": "#e38882"
    }
  },
  {
    "id": "harbor-light",
    "name": "Harbor Light",
    "family": "Harbor",
    "mode": "light",
    "colors": {
      "bg": "#e5e9ec",
      "surface": "#dfe3e7",
      "elevated": "#e9ecee",
      "border": "#bac3cb",
      "border_light": "#bac3cb",
      "text": "#081017",
      "text_dim": "#464d53",
      "accent": "#2a6a86",
      "accent_fg": "#f8fafc",
      "accent_glow": "rgba(42, 106, 134, 0.16)",
      "accent2": "#1260ba",
      "accent2_glow": "rgba(18, 96, 186, 0.14)",
      "logo": "#2a6a86",
      "success": "#137944",
      "warning": "#846409",
      "error": "#c3281d"
    }
  },
  {
    "id": "heather-dark",
    "name": "Heather Dark",
    "family": "Heather",
    "mode": "dark",
    "colors": {
      "bg": "#352836",
      "surface": "#312531",
      "elevated": "#372938",
      "border": "#19131a",
      "border_light": "#19131a",
      "text": "#f1e8f2",
      "text_dim": "#bcb2bd",
      "accent": "#c28bd0",
      "accent_fg": "#0b121b",
      "accent_glow": "rgba(194, 139, 208, 0.16)",
      "accent2": "#7bb1e0",
      "accent2_glow": "rgba(123, 177, 224, 0.14)",
      "logo": "#c28bd0",
      "success": "#6ecf94",
      "warning": "#e5bd6c",
      "error": "#e3828f"
    }
  },
  {
    "id": "heather-light",
    "name": "Heather Light",
    "family": "Heather",
    "mode": "light",
    "colors": {
      "bg": "#ebe6eb",
      "surface": "#e6dfe6",
      "elevated": "#eee9ee",
      "border": "#c9bbc9",
      "border_light": "#c9bbc9",
      "text": "#160817",
      "text_dim": "#524652",
      "accent": "#813993",
      "accent_fg": "#f8fafc",
      "accent_glow": "rgba(129, 57, 147, 0.16)",
      "accent2": "#1163a9",
      "accent2_glow": "rgba(17, 99, 169, 0.14)",
      "logo": "#813993",
      "success": "#13733a",
      "warning": "#8a5f09",
      "error": "#c31d33"
    }
  },
  {
    "id": "kahroba-dark",
    "name": "Kahroba Dark",
    "family": "Kahroba",
    "mode": "dark",
    "colors": {
      "bg": "#423627",
      "surface": "#3c3123",
      "elevated": "#453828",
      "border": "#1d1811",
      "border_light": "#1d1811",
      "text": "#f2eee8",
      "text_dim": "#c1bab2",
      "accent": "#ecbe83",
      "accent_fg": "#0b121b",
      "accent_glow": "rgba(236, 190, 131, 0.16)",
      "accent2": "#7eb8e7",
      "accent2_glow": "rgba(126, 184, 231, 0.14)",
      "logo": "#ecbe83",
      "success": "#71d6a0",
      "warning": "#ebc270",
      "error": "#e8878f"
    }
  },
  {
    "id": "kahroba-light",
    "name": "Kahroba Light",
    "family": "Kahroba",
    "mode": "light",
    "colors": {
      "bg": "#eee5da",
      "surface": "#e9decf",
      "elevated": "#f1e9df",
      "border": "#cfb594",
      "border_light": "#cfb594",
      "text": "#171008",
      "text_dim": "#534c43",
      "accent": "#7e541e",
      "accent_fg": "#f8fafc",
      "accent_glow": "rgba(126, 84, 30, 0.16)",
      "accent2": "#0861a9",
      "accent2_glow": "rgba(8, 97, 169, 0.14)",
      "logo": "#7e541e",
      "success": "#0c773f",
      "warning": "#865c07",
      "error": "#c31826"
    }
  },
  {
    "id": "linen-dark",
    "name": "Linen Dark",
    "family": "Linen",
    "mode": "dark",
    "colors": {
      "bg": "#383227",
      "surface": "#342e24",
      "elevated": "#3a3328",
      "border": "#1d1a14",
      "border_light": "#1d1a14",
      "text": "#f2eee8",
      "text_dim": "#beb9b2",
      "accent": "#d8a579",
      "accent_fg": "#0b121b",
      "accent_glow": "rgba(216, 165, 121, 0.16)",
      "accent2": "#7bbbe0",
      "accent2_glow": "rgba(123, 187, 224, 0.14)",
      "logo": "#d8a579",
      "success": "#6ecf8b",
      "warning": "#e5bd6c",
      "error": "#e38292"
    }
  },
  {
    "id": "linen-light",
    "name": "Linen Light",
    "family": "Linen",
    "mode": "light",
    "colors": {
      "bg": "#efece7",
      "surface": "#ebe7e0",
      "elevated": "#f1eeea",
      "border": "#d4ccbf",
      "border_light": "#d4ccbf",
      "text": "#171108",
      "text_dim": "#534e46",
      "accent": "#925928",
      "accent_fg": "#f8fafc",
      "accent_glow": "rgba(146, 89, 40, 0.16)",
      "accent2": "#116ba1",
      "accent2_glow": "rgba(17, 107, 161, 0.14)",
      "logo": "#925928",
      "success": "#137933",
      "warning": "#916308",
      "error": "#c31d39"
    }
  },
  {
    "id": "moss-dark",
    "name": "Moss Dark",
    "family": "Moss",
    "mode": "dark",
    "colors": {
      "bg": "#2a3627",
      "surface": "#273224",
      "elevated": "#2c3829",
      "border": "#141a13",
      "border_light": "#141a13",
      "text": "#eaf2e8",
      "text_dim": "#b4bdb2",
      "accent": "#7dca8c",
      "accent_fg": "#0b121b",
      "accent_glow": "rgba(125, 202, 140, 0.16)",
      "accent2": "#7bbee0",
      "accent2_glow": "rgba(123, 190, 224, 0.14)",
      "logo": "#7dca8c",
      "success": "#6ecf8b",
      "warning": "#e5c96c",
      "error": "#e38b82"
    }
  },
  {
    "id": "moss-light",
    "name": "Moss Light",
    "family": "Moss",
    "mode": "light",
    "colors": {
      "bg": "#e3e9e2",
      "surface": "#dde3db",
      "elevated": "#e7ebe6",
      "border": "#b8c6b5",
      "border_light": "#b8c6b5",
      "text": "#0b1708",
      "text_dim": "#475245",
      "accent": "#296d37",
      "accent_fg": "#f8fafc",
      "accent_glow": "rgba(41, 109, 55, 0.16)",
      "accent2": "#106590",
      "accent2_glow": "rgba(16, 101, 144, 0.14)",
      "logo": "#296d37",
      "success": "#137933",
      "warning": "#7d620a",
      "error": "#c32e1d"
    }
  },
  {
    "id": "nilofar-dark",
    "name": "Nilofar Dark",
    "family": "Nilofar",
    "mode": "dark",
    "colors": {
      "bg": "#293d40",
      "surface": "#25373a",
      "elevated": "#2a3f43",
      "border": "#121b1c",
      "border_light": "#121b1c",
      "text": "#e9f0f1",
      "text_dim": "#b3bebf",
      "accent": "#86d4e9",
      "accent_fg": "#0b121b",
      "accent_glow": "rgba(134, 212, 233, 0.16)",
      "accent2": "#81aee4",
      "accent2_glow": "rgba(129, 174, 228, 0.14)",
      "logo": "#86d4e9",
      "success": "#74d3aa",
      "warning": "#e8cd73",
      "error": "#e68b89"
    }
  },
  {
    "id": "nilofar-light",
    "name": "Nilofar Light",
    "family": "Nilofar",
    "mode": "light",
    "colors": {
      "bg": "#dceaec",
      "surface": "#d1e4e7",
      "elevated": "#e0edf0",
      "border": "#98c3cb",
      "border_light": "#98c3cb",
      "text": "#091416",
      "text_dim": "#445052",
      "accent": "#1e687f",
      "accent_fg": "#f8fafc",
      "accent_glow": "rgba(30, 104, 127, 0.16)",
      "accent2": "#0c59b6",
      "accent2_glow": "rgba(12, 89, 182, 0.14)",
      "logo": "#1e687f",
      "success": "#0f7549",
      "warning": "#7b610b",
      "error": "#bf1f1c"
    }
  },
  {
    "id": "quartz-dark",
    "name": "Quartz Dark",
    "family": "Quartz",
    "mode": "dark",
    "colors": {
      "bg": "#2d2f34",
      "surface": "#292b30",
      "elevated": "#2f3137",
      "border": "#151618",
      "border_light": "#151618",
      "text": "#e8ebf2",
      "text_dim": "#b4b6bd",
      "accent": "#91a3d4",
      "accent_fg": "#0b121b",
      "accent_glow": "rgba(145, 163, 212, 0.16)",
      "accent2": "#7ba7e0",
      "accent2_glow": "rgba(123, 167, 224, 0.14)",
      "logo": "#91a3d4",
      "success": "#6ecfa1",
      "warning": "#e5c16c",
      "error": "#e38285"
    }
  },
  {
    "id": "quartz-light",
    "name": "Quartz Light",
    "family": "Quartz",
    "mode": "light",
    "colors": {
      "bg": "#e7e8e9",
      "surface": "#e0e1e3",
      "elevated": "#eaebec",
      "border": "#bdbfc3",
      "border_light": "#bdbfc3",
      "text": "#080d17",
      "text_dim": "#464a52",
      "accent": "#375095",
      "accent_fg": "#f8fafc",
      "accent_glow": "rgba(55, 80, 149, 0.16)",
      "accent2": "#125bba",
      "accent2_glow": "rgba(18, 91, 186, 0.14)",
      "logo": "#375095",
      "success": "#137347",
      "warning": "#845f09",
      "error": "#c31d23"
    }
  },
  {
    "id": "sepehr-dark",
    "name": "Sepehr Dark",
    "family": "Sepehr",
    "mode": "dark",
    "colors": {
      "bg": "#272c42",
      "surface": "#23283c",
      "elevated": "#282e45",
      "border": "#11131d",
      "border_light": "#11131d",
      "text": "#e8eaf2",
      "text_dim": "#b2b5c1",
      "accent": "#8398ec",
      "accent_fg": "#0b121b",
      "accent_glow": "rgba(131, 152, 236, 0.16)",
      "accent2": "#7eb8e7",
      "accent2_glow": "rgba(126, 184, 231, 0.14)",
      "logo": "#8398ec",
      "success": "#71d6a0",
      "warning": "#ebc270",
      "error": "#e8878f"
    }
  },
  {
    "id": "sepehr-light",
    "name": "Sepehr Light",
    "family": "Sepehr",
    "mode": "light",
    "colors": {
      "bg": "#dadeee",
      "surface": "#cfd4e9",
      "elevated": "#dfe3f1",
      "border": "#94a0cf",
      "border_light": "#94a0cf",
      "text": "#080b17",
      "text_dim": "#434653",
      "accent": "#2442bc",
      "accent_fg": "#f8fafc",
      "accent_glow": "rgba(36, 66, 188, 0.16)",
      "accent2": "#095ca1",
      "accent2_glow": "rgba(9, 92, 161, 0.14)",
      "logo": "#2442bc",
      "success": "#0c6c3a",
      "warning": "#7e5708",
      "error": "#ba1725"
    }
  },
  {
    "id": "setareh-dark",
    "name": "Setareh Dark",
    "family": "Setareh",
    "mode": "dark",
    "colors": {
      "bg": "#2c2a35",
      "surface": "#27262f",
      "elevated": "#2e2c37",
      "border": "#111014",
      "border_light": "#111014",
      "text": "#e6e5eb",
      "text_dim": "#b2b1b8",
      "accent": "#a69dd2",
      "accent_fg": "#0b121b",
      "accent_glow": "rgba(166, 157, 210, 0.16)",
      "accent2": "#84bde1",
      "accent2_glow": "rgba(132, 189, 225, 0.14)",
      "logo": "#a69dd2",
      "success": "#77d09b",
      "warning": "#e4b877",
      "error": "#e28d9a"
    }
  },
  {
    "id": "setareh-light",
    "name": "Setareh Light",
    "family": "Setareh",
    "mode": "light",
    "colors": {
      "bg": "#e1e0e8",
      "surface": "#d8d7e1",
      "elevated": "#e5e4ec",
      "border": "#a9a5be",
      "border_light": "#a9a5be",
      "text": "#0d0c13",
      "text_dim": "#48474f",
      "accent": "#574a96",
      "accent_fg": "#f8fafc",
      "accent_glow": "rgba(87, 74, 150, 0.16)",
      "accent2": "#125f90",
      "accent2_glow": "rgba(18, 95, 144, 0.14)",
      "logo": "#574a96",
      "success": "#137139",
      "warning": "#85550f",
      "error": "#b92239"
    }
  },
  {
    "id": "simorgh-dark",
    "name": "Simorgh Dark",
    "family": "Simorgh",
    "mode": "dark",
    "colors": {
      "bg": "#32233c",
      "surface": "#2d1f36",
      "elevated": "#34243f",
      "border": "#130d17",
      "border_light": "#5a4e62",
      "text": "#e9e1ee",
      "text_dim": "#b6acbc",
      "accent": "#efbf80",
      "accent_fg": "#0b121b",
      "accent_glow": "rgba(239, 191, 128, 0.16)",
      "accent2": "#7bc3ea",
      "accent2_glow": "rgba(123, 195, 234, 0.14)",
      "logo": "#efbf80",
      "success": "#6ed995",
      "warning": "#eeb66d",
      "error": "#ea8597"
    }
  },
  {
    "id": "simorgh-light",
    "name": "Simorgh Light",
    "family": "Simorgh",
    "mode": "light",
    "colors": {
      "bg": "#e6daee",
      "surface": "#dfcfe9",
      "elevated": "#eadff1",
      "border": "#b794cf",
      "border_light": "#b794cf",
      "text": "#110817",
      "text_dim": "#4d4353",
      "accent": "#784f1b",
      "accent_fg": "#f8fafc",
      "accent_glow": "rgba(120, 79, 27, 0.16)",
      "accent2": "#066194",
      "accent2_glow": "rgba(6, 97, 148, 0.14)",
      "logo": "#784f1b",
      "success": "#096f30",
      "warning": "#894f04",
      "error": "#be1433"
    }
  },
  {
    "id": "yasi-dark",
    "name": "Yasi Dark",
    "family": "Yasi",
    "mode": "dark",
    "colors": {
      "bg": "#2a2742",
      "surface": "#26233c",
      "elevated": "#2c2845",
      "border": "#12111d",
      "border_light": "#555268",
      "text": "#e9e8f2",
      "text_dim": "#b4b2c1",
      "accent": "#9383ec",
      "accent_fg": "#0b121b",
      "accent_glow": "rgba(147, 131, 236, 0.16)",
      "accent2": "#7eb8e7",
      "accent2_glow": "rgba(126, 184, 231, 0.14)",
      "logo": "#9383ec",
      "success": "#71d69c",
      "warning": "#ebbe70",
      "error": "#e8878f"
    }
  },
  {
    "id": "yasi-light",
    "name": "Yasi Light",
    "family": "Yasi",
    "mode": "light",
    "colors": {
      "bg": "#dcdaee",
      "surface": "#d2cfe9",
      "elevated": "#e1dff1",
      "border": "#9b94cf",
      "border_light": "#9b94cf",
      "text": "#0a0817",
      "text_dim": "#454353",
      "accent": "#3b24bc",
      "accent_fg": "#f8fafc",
      "accent_glow": "rgba(59, 36, 188, 0.16)",
      "accent2": "#095ca1",
      "accent2_glow": "rgba(9, 92, 161, 0.14)",
      "logo": "#3b24bc",
      "success": "#0c6c37",
      "warning": "#7e5208",
      "error": "#ba1725"
    }
  },
  {
    "id": "zafaran-dark",
    "name": "Zafaran Dark",
    "family": "Zafaran",
    "mode": "dark",
    "colors": {
      "bg": "#423a27",
      "surface": "#3c3523",
      "elevated": "#453d28",
      "border": "#1d1a11",
      "border_light": "#1d1a11",
      "text": "#f2efe8",
      "text_dim": "#c1bcb2",
      "accent": "#efc880",
      "accent_fg": "#0b121b",
      "accent_glow": "rgba(239, 200, 128, 0.16)",
      "accent2": "#7eb2e7",
      "accent2_glow": "rgba(126, 178, 231, 0.14)",
      "logo": "#efc880",
      "success": "#71d6a5",
      "warning": "#ebc870",
      "error": "#e8878a"
    }
  },
  {
    "id": "zafaran-light",
    "name": "Zafaran Light",
    "family": "Zafaran",
    "mode": "light",
    "colors": {
      "bg": "#f1ede1",
      "surface": "#ece6d6",
      "elevated": "#f4f0e6",
      "border": "#d2c39b",
      "border_light": "#d2c39b",
      "text": "#1f190b",
      "text_dim": "#5a5447",
      "accent": "#815d1c",
      "accent_fg": "#f8fafc",
      "accent_glow": "rgba(129, 93, 28, 0.16)",
      "accent2": "#0861ba",
      "accent2_glow": "rgba(8, 97, 186, 0.14)",
      "logo": "#815d1c",
      "success": "#0c7744",
      "warning": "#866207",
      "error": "#c3181e"
    }
  },
  {
    "id": "zeytoon-dark",
    "name": "Zeytoon Dark",
    "family": "Zeytoon",
    "mode": "dark",
    "colors": {
      "bg": "#323f2a",
      "surface": "#2e3a26",
      "elevated": "#34422b",
      "border": "#161c12",
      "border_light": "#161c12",
      "text": "#ecf1e9",
      "text_dim": "#b8bfb4",
      "accent": "#a8e788",
      "accent_fg": "#0b121b",
      "accent_glow": "rgba(168, 231, 136, 0.16)",
      "accent2": "#82b1e3",
      "accent2_glow": "rgba(130, 177, 227, 0.14)",
      "logo": "#a8e788",
      "success": "#75d2a7",
      "warning": "#e6c875",
      "error": "#e48b8c"
    }
  },
  {
    "id": "zeytoon-light",
    "name": "Zeytoon Light",
    "family": "Zeytoon",
    "mode": "light",
    "colors": {
      "bg": "#e2ecdc",
      "surface": "#dae6d2",
      "elevated": "#e7efe1",
      "border": "#adc99a",
      "border_light": "#adc99a",
      "text": "#0e1609",
      "text_dim": "#495244",
      "accent": "#366921",
      "accent_fg": "#f8fafc",
      "accent_glow": "rgba(54, 105, 33, 0.16)",
      "accent2": "#0f5eb3",
      "accent2_glow": "rgba(15, 94, 179, 0.14)",
      "logo": "#366921",
      "success": "#117848",
      "warning": "#81610c",
      "error": "#bc1f21"
    }
  }
];

export const DEFAULT_THEME_ID = "macos-light";

export function applyThemeToDocument(theme: StudioTheme): void {
  const root = document.documentElement;
  const c = theme.colors;
  root.style.setProperty("--evoury-bg", c.bg);
  root.style.setProperty("--evoury-surface", c.surface);
  root.style.setProperty("--evoury-elevated", c.elevated);
  root.style.setProperty("--evoury-border", c.border);
  root.style.setProperty("--evoury-border-light", c.border_light);
  root.style.setProperty("--evoury-text", c.text);
  root.style.setProperty("--evoury-text-dim", c.text_dim);
  root.style.setProperty("--evoury-accent", c.accent);
  root.style.setProperty("--evoury-accent-fg", c.accent_fg || "#0b121b");
  root.style.setProperty("--evoury-accent-glow", c.accent_glow);
  root.style.setProperty("--evoury-accent2", c.accent2);
  root.style.setProperty("--evoury-accent2-glow", c.accent2_glow);
  root.style.setProperty("--evoury-logo", c.logo);
  root.style.setProperty("--evoury-success", c.success);
  root.style.setProperty("--evoury-warning", c.warning);
  root.style.setProperty("--evoury-error", c.error);
  root.classList.toggle("dark", theme.mode === "dark");
  root.dataset.themeMode = theme.mode;
  root.dataset.themeId = theme.id;
}
