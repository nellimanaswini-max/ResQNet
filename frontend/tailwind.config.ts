import type { Config } from "tailwindcss";
export default {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {extend: {colors: {primary:"#006355", "primary-foreground":"#ffffff"}}},
  plugins: [],
} satisfies Config;
