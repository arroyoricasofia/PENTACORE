import { ssrRenderAttrs, ssrRenderStyle } from "vue/server-renderer";
import { useSSRContext } from "vue";
import { _ as _export_sfc } from "./plugin-vue_export-helper.1tPrXgE0.js";
const __pageData = JSON.parse('{"title":"Model","description":"","frontmatter":{},"headers":[],"relativePath":"files/applications/model.md","filePath":"files/applications/model.md"}');
const _sfc_main = { name: "files/applications/model.md" };
function _sfc_ssrRender(_ctx, _push, _parent, _attrs, $props, $setup, $data, $options) {
  _push(`<div${ssrRenderAttrs(_attrs)}><h1 id="model" tabindex="-1">Model <a class="header-anchor" href="#model" aria-label="Permalink to “Model”">​</a></h1><p>AI model training and inference services using LightBGM for predictive analytics and machine learning tasks.</p><div class="language-bash"><button title="Copy Code" class="copy"></button><span class="lang">bash</span><pre class="shiki shiki-themes github-light github-dark" style="${ssrRenderStyle({ "--shiki-light": "#24292e", "--shiki-dark": "#e1e4e8", "--shiki-light-bg": "#fff", "--shiki-dark-bg": "#24292e" })}" tabindex="0" dir="ltr"><code><span class="line"><span style="${ssrRenderStyle({ "--shiki-light": "#6F42C1", "--shiki-dark": "#B392F0" })}">moon</span><span style="${ssrRenderStyle({ "--shiki-light": "#032F62", "--shiki-dark": "#9ECBFF" })}"> project</span><span style="${ssrRenderStyle({ "--shiki-light": "#032F62", "--shiki-dark": "#9ECBFF" })}"> model</span></span></code></pre></div><p><strong>Alias</strong>: <code>@pentacore/model</code></p><h2 id="tags" tabindex="-1">Tags <a class="header-anchor" href="#tags" aria-label="Permalink to “Tags”">​</a></h2><ul><li>ai-model</li><li>light-bgm</li><li>fast-api</li><li>python</li></ul><h2 id="tasks" tabindex="-1">Tasks <a class="header-anchor" href="#tasks" aria-label="Permalink to “Tasks”">​</a></h2><p><strong>venv:</strong><br> › <code>python -m venv .venv</code></p><p><strong>install:</strong><br> › <code>.venv/Scripts/pip install -r requirements.txt</code></p><p><strong>init:</strong><br> deps:</p><p>› <code>venv</code></p><p>› <code>install</code></p><p>add:<br> › <code>pip install</code></p><blockquote><p>Use as <code>moon run model:add -- &lt;package-name&gt;</code> to add a new package.</p></blockquote><p><strong>dev:</strong><br> › <code>fastapi dev main.py</code></p></div>`);
}
const _sfc_setup = _sfc_main.setup;
_sfc_main.setup = (props, ctx) => {
  const ssrContext = useSSRContext();
  (ssrContext.modules || (ssrContext.modules = /* @__PURE__ */ new Set())).add("files/applications/model.md");
  return _sfc_setup ? _sfc_setup(props, ctx) : void 0;
};
const model = /* @__PURE__ */ _export_sfc(_sfc_main, [["ssrRender", _sfc_ssrRender]]);
export {
  __pageData,
  model as default
};
