// @ts-check
import { existsSync } from "node:fs";
import { defineConfig } from "astro/config";
import mdx from "@astrojs/mdx";
import sitemap from "@astrojs/sitemap";
import remarkMath from "remark-math";
import rehypeKatex from "rehype-katex";

export default defineConfig({
  site: "https://skinkebravia.github.io",
  integrations: [mdx(), sitemap()],
  // Serve the static reading archives at the same directory URLs as GitHub Pages.
  vite: {
    plugins: [{
      name: "reading-directory-index",
      configureServer(server) {
        server.middlewares.use((req, _res, next) => {
          const pathname = req.url?.split("?")[0];
          if (pathname && /^\/reading\/(?:books|papers)\/(?:[\w-][\w.-]*\/)+$/.test(pathname)) {
            const index = pathname + "index.html";
            if (existsSync(new URL("./public" + index, import.meta.url))) {
              req.url = req.url?.replace(pathname, index);
            }
          }
          next();
        });
      },
    }],
  },
  markdown: {
    remarkPlugins: [remarkMath],
    rehypePlugins: [rehypeKatex],
    shikiConfig: { theme: "vesper" },
  },
});
