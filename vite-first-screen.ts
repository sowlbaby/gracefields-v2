/*
 * The staff dashboard opens in three downloads one after another: the main file, then the staff shell,
 * then the dashboard page with its charts, each waiting for the last to arrive and run. This plugin
 * writes a tiny script near the top of index.html that starts the shell's and the dashboard's files
 * downloading at once, alongside the main file, when the app opens on the dashboard.
 * Only on the dashboard address and never for the member role, so the phone app does not fetch the
 * desktop screens. The file names change every build, so they are filled in from the bundle here.
 */
import type { IndexHtmlTransformContext, Plugin } from 'vite';

type Bundle = NonNullable<IndexHtmlTransformContext['bundle']>;
type Chunk = Extract<Bundle[string], { type: 'chunk' }>;

/** The pages the dashboard address opens with. */
const FIRST_SCREEN = ['src/components/layout/AppShell.tsx', 'src/pages/LeadershipDashboardPage.tsx'];
/** Where the preview role is kept (src/context/AuthRoleContext.tsx). */
const ROLE_KEY = 'gracefields_cms_preview_role';

function filesFor(bundle: Bundle, base: string): string[] {
  const chunks = Object.values(bundle).filter((c): c is Chunk => c.type === 'chunk');
  const byName = new Map(chunks.map((c) => [c.fileName, c]));
  // Files the main file already preloads from index.html.
  const loaded = new Set<string>();
  const walk = (c: Chunk | undefined, into: Set<string>) => {
    if (!c || into.has(c.fileName)) return;
    into.add(c.fileName);
    c.imports.forEach((f) => walk(byName.get(f), into));
  };
  chunks.filter((c) => c.isEntry).forEach((c) => walk(c, loaded));
  const cssOf = (files: Iterable<string>) => new Set([...files].flatMap((f) => [...(byName.get(f)?.viteMetadata?.importedCss ?? [])]));
  const loadedCss = cssOf(loaded);
  const wanted = new Set<string>();
  for (const page of FIRST_SCREEN) walk(chunks.find((c) => c.facadeModuleId?.replace(/\\/g, '/').endsWith(page)), wanted);
  const css = [...cssOf(wanted)].filter((f) => !loadedCss.has(f));
  return [...wanted].filter((f) => !loaded.has(f)).concat(css).map((f) => base + f);
}

export function firstScreen(): Plugin {
  let base = '/';
  return {
    name: 'gracefields-first-screen',
    apply: 'build',
    configResolved(config) {
      base = config.base;
    },
    transformIndexHtml: {
      order: 'post',
      handler(html, ctx) {
        if (!ctx.bundle) return html;
        const files = filesFor(ctx.bundle, base);
        if (!files.length) return html;
        const script = `<script>
      // Dashboard files start downloading with the main file (see vite-first-screen.ts).
      try {
        if (/^(#\\/?)?$/.test(location.hash) && localStorage.getItem('${ROLE_KEY}') !== 'member') {
          ${JSON.stringify(files)}.forEach(function (f) {
            var l = document.createElement('link');
            if (/\\.css$/.test(f)) { l.rel = 'preload'; l.as = 'style'; } else { l.rel = 'modulepreload'; l.crossOrigin = ''; }
            l.href = f;
            document.head.appendChild(l);
          });
        }
      } catch (e) {}
    </script>`;
        // After the main file and its preloads, so it never queues ahead of them, and before the built
        // stylesheet: a script after a stylesheet waits for it to arrive before it runs.
        return html.replace(/(\s*<link rel="stylesheet" crossorigin)/, `\n    ${script}$1`);
      },
    },
  };
}
