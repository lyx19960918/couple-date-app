import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "我们约会吧",
    short_name: "约会吧",
    description: "只属于两个人的约会计划与互动空间。",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#fcfdff",
    theme_color: "#20232d",
    orientation: "portrait-primary",
    lang: "zh-CN",
    categories: ["lifestyle", "social"],
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
