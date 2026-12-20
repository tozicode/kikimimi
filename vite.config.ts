import { defineConfig } from "vite";
import { VitePWA } from "vite-plugin-pwa";

// GitHub Pages ではリポジトリ名がパスに入る
export default defineConfig(({ command }) => ({
  base: command === "build" ? "/kikimimi/" : "/",
  plugins: [
    VitePWA({
      registerType: "autoUpdate",
      includeAssets: ["favicon.svg", "apple-touch-icon.png"],
      manifest: {
        name: "kikimimi ― コード音感の訓練",
        short_name: "kikimimi",
        description: "コードを聴き分ける耳を鍛える訓練アプリ",
        lang: "ja",
        theme_color: "#16181d",
        background_color: "#16181d",
        display: "standalone",
        orientation: "portrait",
        icons: [
          { src: "icon-192.png", sizes: "192x192", type: "image/png" },
          { src: "icon-512.png", sizes: "512x512", type: "image/png" },
          { src: "icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
        ],
      },
      workbox: {
        // ピアノのサンプルもインストール時に端末へ保存し、オフラインでも鳴らせるようにする
        globPatterns: ["**/*.{js,css,html,svg,png,mp3}"],
      },
    }),
  ],
}));
