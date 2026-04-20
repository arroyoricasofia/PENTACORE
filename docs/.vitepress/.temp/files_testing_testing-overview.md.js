import { ssrRenderAttrs, ssrRenderStyle } from "vue/server-renderer";
import { useSSRContext } from "vue";
import { _ as _export_sfc } from "./plugin-vue_export-helper.1tPrXgE0.js";
const __pageData = JSON.parse('{"title":"Tesating Overview","description":"","frontmatter":{},"headers":[],"relativePath":"files/testing/testing-overview.md","filePath":"files/testing/testing-overview.md"}');
const _sfc_main = { name: "files/testing/testing-overview.md" };
function _sfc_ssrRender(_ctx, _push, _parent, _attrs, $props, $setup, $data, $options) {
  _push(`<div${ssrRenderAttrs(_attrs)}><h1 id="tesating-overview" tabindex="-1">Tesating Overview <a class="header-anchor" href="#tesating-overview" aria-label="Permalink to “Tesating Overview”">​</a></h1><p>structure and coverage of tests in the application</p><h2 id="structure" tabindex="-1">Structure <a class="header-anchor" href="#structure" aria-label="Permalink to “Structure”">​</a></h2><p>Tests are located within the API application directory under the <code>tests</code> folder. The tests are organized into subdirectories based on the functionality they cover, such as <code>unit</code>, <code>stress</code>, <code>browser</code>, and <code>e2e</code> (end-to-end) tests.</p><div class="language-plaintext"><button title="Copy Code" class="copy"></button><span class="lang">plaintext</span><pre class="shiki shiki-themes github-light github-dark" style="${ssrRenderStyle({ "--shiki-light": "#24292e", "--shiki-dark": "#e1e4e8", "--shiki-light-bg": "#fff", "--shiki-dark-bg": "#24292e" })}" tabindex="0" dir="ltr"><code><span class="line"><span>backend/</span></span>
<span class="line"><span>    ├── api/                 </span></span>
<span class="line"><span>        ├──    tests/ </span></span>
<span class="line"><span>            ├──    browser/ </span></span>
<span class="line"><span>            ├──    e2e/ </span></span>
<span class="line"><span>            ├──    unit/ </span></span>
<span class="line"><span>            ├──    stress/</span></span></code></pre></div></div>`);
}
const _sfc_setup = _sfc_main.setup;
_sfc_main.setup = (props, ctx) => {
  const ssrContext = useSSRContext();
  (ssrContext.modules || (ssrContext.modules = /* @__PURE__ */ new Set())).add("files/testing/testing-overview.md");
  return _sfc_setup ? _sfc_setup(props, ctx) : void 0;
};
const testingOverview = /* @__PURE__ */ _export_sfc(_sfc_main, [["ssrRender", _sfc_ssrRender]]);
export {
  __pageData,
  testingOverview as default
};
