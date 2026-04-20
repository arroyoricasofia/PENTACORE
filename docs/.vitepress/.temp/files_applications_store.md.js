import { ssrRenderAttrs, ssrRenderStyle } from "vue/server-renderer";
import { useSSRContext } from "vue";
import { _ as _export_sfc } from "./plugin-vue_export-helper.1tPrXgE0.js";
const __pageData = JSON.parse('{"title":"Store","description":"","frontmatter":{},"headers":[],"relativePath":"files/applications/store.md","filePath":"files/applications/store.md"}');
const _sfc_main = { name: "files/applications/store.md" };
function _sfc_ssrRender(_ctx, _push, _parent, _attrs, $props, $setup, $data, $options) {
  _push(`<div${ssrRenderAttrs(_attrs)}><h1 id="store" tabindex="-1">Store <a class="header-anchor" href="#store" aria-label="Permalink to “Store”">​</a></h1><p>Public customer-facing application built with Angular, featuring Server-Side Rendering (SSR) for enhanced performance and SEO. It serves as the primary interface for customers to browse and purchase products.</p><div class="language-bash"><button title="Copy Code" class="copy"></button><span class="lang">bash</span><pre class="shiki shiki-themes github-light github-dark" style="${ssrRenderStyle({ "--shiki-light": "#24292e", "--shiki-dark": "#e1e4e8", "--shiki-light-bg": "#fff", "--shiki-dark-bg": "#24292e" })}" tabindex="0" dir="ltr"><code><span class="line"><span style="${ssrRenderStyle({ "--shiki-light": "#6F42C1", "--shiki-dark": "#B392F0" })}">moon</span><span style="${ssrRenderStyle({ "--shiki-light": "#032F62", "--shiki-dark": "#9ECBFF" })}"> project</span><span style="${ssrRenderStyle({ "--shiki-light": "#032F62", "--shiki-dark": "#9ECBFF" })}"> store</span></span></code></pre></div><p><strong>Alias</strong>: <code>@pentacore/store</code></p><h2 id="depends-on" tabindex="-1">Depends on: <a class="header-anchor" href="#depends-on" aria-label="Permalink to “Depends on:”">​</a></h2><ul><li><a href="./packages.html#validators">validators</a></li><li><a href="./packages.html#utils">utils</a></li><li><a href="./packages.html#models">models</a></li></ul><h2 id="tags" tabindex="-1">Tags <a class="header-anchor" href="#tags" aria-label="Permalink to “Tags”">​</a></h2><ul><li>angular</li><li>store</li><li>tailwind</li><li>scss</li></ul><h2 id="tasks" tabindex="-1">Tasks <a class="header-anchor" href="#tasks" aria-label="Permalink to “Tasks”">​</a></h2><p><strong>build:</strong><br> › <code>ng build</code></p><p><strong>lint:</strong><br> › <code>ng lint</code></p><p><strong>ng:</strong><br> › <code>ng</code></p><p><strong>start:</strong><br> › <code>ng serve</code></p><p><strong>test:</strong><br> › <code>ng test</code></p><p><strong>typecheck:</strong><br> › <code>tsc --noEmit --pretty</code></p><p><strong>watch:</strong><br> › <code>ng build --watch --configuration development</code></p></div>`);
}
const _sfc_setup = _sfc_main.setup;
_sfc_main.setup = (props, ctx) => {
  const ssrContext = useSSRContext();
  (ssrContext.modules || (ssrContext.modules = /* @__PURE__ */ new Set())).add("files/applications/store.md");
  return _sfc_setup ? _sfc_setup(props, ctx) : void 0;
};
const store = /* @__PURE__ */ _export_sfc(_sfc_main, [["ssrRender", _sfc_ssrRender]]);
export {
  __pageData,
  store as default
};
