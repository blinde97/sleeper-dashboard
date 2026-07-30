import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: {
    extend: {
      colors: {
        bg: "#0b0f14",
        panel: "#121821",
        line: "#232c38",
        ink: "#e7edf5",
        sub: "#8ea0b5",
        accent: "#4fd1c5",
      },
    },
  },
  plugins: [],
};
export default config;
