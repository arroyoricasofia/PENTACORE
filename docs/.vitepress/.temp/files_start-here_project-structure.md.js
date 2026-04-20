import { ssrRenderAttrs, ssrRenderAttr, ssrRenderStyle } from "vue/server-renderer";
import { useSSRContext } from "vue";
import { _ as _export_sfc } from "./plugin-vue_export-helper.1tPrXgE0.js";
const _imports_0 = "/assets/projects_graph.DWeOjv-J.png";
const __pageData = JSON.parse('{"title":"Project Structure","description":"","frontmatter":{},"headers":[],"relativePath":"files/start-here/project-structure.md","filePath":"files/start-here/project-structure.md"}');
const _sfc_main = { name: "files/start-here/project-structure.md" };
function _sfc_ssrRender(_ctx, _push, _parent, _attrs, $props, $setup, $data, $options) {
  _push(`<div${ssrRenderAttrs(_attrs)}><h1 id="project-structure" tabindex="-1">Project Structure <a class="header-anchor" href="#project-structure" aria-label="Permalink to “Project Structure”">​</a></h1><p>The project is organized into several key directories and files to help you navigate and understand its structure.</p><hr><p><img${ssrRenderAttr("src", _imports_0)} alt="projects_graph"> The project is split into two parts: <code>applications</code> and <code>packages</code>.</p><p><code>applications</code> are deployable projects, such as web applications and services.</p><blockquote><p><strong>e.g.</strong> <a href="./../applications/store.html"><code>store</code></a>, <a href="./../applications/portal.html"><code>portal</code></a>, <a href="./../applications/internal.html"><code>internal</code></a>, <a href="./../applications/api.html"><code>api</code></a>, and <a href="./../applications/model.html"><code>model</code></a></p></blockquote><p><code>packages</code> are shared libraries and utilities used across multiple applications.</p><blockquote><p><strong>e.g.</strong> <a href="./../applications/packages.html#ui"><code>ui</code></a>, <a href="./../applications/packages.html#models"><code>models</code></a>, <a href="./../applications/packages.html#styles"><code>styles</code></a>, <a href="./../applications/packages.html#utils"><code>utils</code></a>, <a href="./../applications/packages.html#validators"><code>validators</code></a></p></blockquote><p>To visualize the relationships between projects in the monorepo:</p><div class="language-bash"><button title="Copy Code" class="copy"></button><span class="lang">bash</span><pre class="shiki shiki-themes github-light github-dark" style="${ssrRenderStyle({ "--shiki-light": "#24292e", "--shiki-dark": "#e1e4e8", "--shiki-light-bg": "#fff", "--shiki-dark-bg": "#24292e" })}" tabindex="0" dir="ltr"><code><span class="line"><span style="${ssrRenderStyle({ "--shiki-light": "#6F42C1", "--shiki-dark": "#B392F0" })}">moon</span><span style="${ssrRenderStyle({ "--shiki-light": "#032F62", "--shiki-dark": "#9ECBFF" })}"> project</span><span style="${ssrRenderStyle({ "--shiki-light": "#032F62", "--shiki-dark": "#9ECBFF" })}"> graph</span></span></code></pre></div><hr><h2 id="directory-structure" tabindex="-1">Directory Structure <a class="header-anchor" href="#directory-structure" aria-label="Permalink to “Directory Structure”">​</a></h2><div class="language-plaintext"><button title="Copy Code" class="copy"></button><span class="lang">plaintext</span><pre class="shiki shiki-themes github-light github-dark" style="${ssrRenderStyle({ "--shiki-light": "#24292e", "--shiki-dark": "#e1e4e8", "--shiki-light-bg": "#fff", "--shiki-dark-bg": "#24292e" })}" tabindex="0" dir="ltr"><code><span class="line"><span>frontend/    </span></span>
<span class="line"><span>    ├── apps/   </span></span>
<span class="line"><span>        ├── internal/                     </span></span>
<span class="line"><span>        ├── portal/              </span></span>
<span class="line"><span>        ├── store/                   </span></span>
<span class="line"><span>    ├── libs/</span></span>
<span class="line"><span>        ├── ui /</span></span>
<span class="line"><span>            ├── spartan/         &lt;- Spartan components, import from here</span></span>
<span class="line"><span>            ├── components/  &lt;- Custom Created Components</span></span>
<span class="line"><span>        ├── styes/</span></span>
<span class="line"><span>            ├──global.scss      &lt;- Inherited by every angular application, modify accordingly</span></span>
<span class="line"><span>            ├──mixins.scss      </span></span>
<span class="line"><span>            ├──variables.scss</span></span>
<span class="line"><span>    ├── angular.json</span></span>
<span class="line"><span>    </span></span>
<span class="line"><span>backend/</span></span>
<span class="line"><span>    ├── api/                 </span></span>
<span class="line"><span>        ├──    tests/ </span></span>
<span class="line"><span>    ├── model/                </span></span>
<span class="line"><span>     </span></span>
<span class="line"><span>packages/             </span></span>
<span class="line"><span>    ├── models/                 </span></span>
<span class="line"><span>    ├── utils/           </span></span>
<span class="line"><span>    └── validators/       </span></span>
<span class="line"><span>.moon/                  </span></span>
<span class="line"><span>    ├── toolchain.yml            </span></span>
<span class="line"><span>    ├── workspace.yml   </span></span>
<span class="line"><span>docs/        </span></span>
<span class="line"><span>README.md                 </span></span>
<span class="line"><span>pnpm-workspace.yaml      </span></span>
<span class="line"><span>tsconfig.json          &lt;- TypeScript configuration for the monorepo (Inherited by projects)</span></span></code></pre></div><h2 id="using-shared-packages" tabindex="-1">Using shared packages <a class="header-anchor" href="#using-shared-packages" aria-label="Permalink to “Using shared packages”">​</a></h2><p>Shared packages can be imported into application projects as needed.</p><p>Use the package name prefixed with <code>@pentacore/</code> to import components, objects, and utilities from shared packages.</p><p><strong>e.g.</strong> to use the <code>User</code> model inside <code>models</code> package in an angular application:</p><div class="language-typescript"><button title="Copy Code" class="copy"></button><span class="lang">typescript</span><pre class="shiki shiki-themes github-light github-dark" style="${ssrRenderStyle({ "--shiki-light": "#24292e", "--shiki-dark": "#e1e4e8", "--shiki-light-bg": "#fff", "--shiki-dark-bg": "#24292e" })}" tabindex="0" dir="ltr"><code><span class="line"><span style="${ssrRenderStyle({ "--shiki-light": "#D73A49", "--shiki-dark": "#F97583" })}">import</span><span style="${ssrRenderStyle({ "--shiki-light": "#24292E", "--shiki-dark": "#E1E4E8" })}"> { Button } </span><span style="${ssrRenderStyle({ "--shiki-light": "#D73A49", "--shiki-dark": "#F97583" })}">from</span><span style="${ssrRenderStyle({ "--shiki-light": "#032F62", "--shiki-dark": "#9ECBFF" })}"> &#39;@pentacore/ui&#39;</span><span style="${ssrRenderStyle({ "--shiki-light": "#24292E", "--shiki-dark": "#E1E4E8" })}">;</span></span></code></pre></div><blockquote><p><strong>Note:</strong> Not all packages are compatible with every application technology. Ensure that the package you are importing is compatible with the application&#39;s framework and runtime environment.</p></blockquote><h2 id="project-dependencies" tabindex="-1">Project Dependencies <a class="header-anchor" href="#project-dependencies" aria-label="Permalink to “Project Dependencies”">​</a></h2><p>Projects can depend on other projects within the monorepo. These dependencies are managed by Moonrepo and are defined in each project&#39;s <code>moon.yml</code> file.</p><p>To see all dependencies for a specific project:</p><div class="language-bash"><button title="Copy Code" class="copy"></button><span class="lang">bash</span><pre class="shiki shiki-themes github-light github-dark" style="${ssrRenderStyle({ "--shiki-light": "#24292e", "--shiki-dark": "#e1e4e8", "--shiki-light-bg": "#fff", "--shiki-dark-bg": "#24292e" })}" tabindex="0" dir="ltr"><code><span class="line"><span style="${ssrRenderStyle({ "--shiki-light": "#6F42C1", "--shiki-dark": "#B392F0" })}">moon</span><span style="${ssrRenderStyle({ "--shiki-light": "#032F62", "--shiki-dark": "#9ECBFF" })}"> project</span><span style="${ssrRenderStyle({ "--shiki-light": "#D73A49", "--shiki-dark": "#F97583" })}"> &lt;</span><span style="${ssrRenderStyle({ "--shiki-light": "#032F62", "--shiki-dark": "#9ECBFF" })}">projec</span><span style="${ssrRenderStyle({ "--shiki-light": "#24292E", "--shiki-dark": "#E1E4E8" })}">t</span><span style="${ssrRenderStyle({ "--shiki-light": "#D73A49", "--shiki-dark": "#F97583" })}">&gt;</span></span></code></pre></div></div>`);
}
const _sfc_setup = _sfc_main.setup;
_sfc_main.setup = (props, ctx) => {
  const ssrContext = useSSRContext();
  (ssrContext.modules || (ssrContext.modules = /* @__PURE__ */ new Set())).add("files/start-here/project-structure.md");
  return _sfc_setup ? _sfc_setup(props, ctx) : void 0;
};
const projectStructure = /* @__PURE__ */ _export_sfc(_sfc_main, [["ssrRender", _sfc_ssrRender]]);
export {
  __pageData,
  projectStructure as default
};
