// Compile the installed candidate components and workers with the pinned upstream Solid runtime.
import {createRequire} from 'node:module';
import {pathToFileURL} from 'node:url';
import {resolve, join} from 'node:path';
const [webK, outDir, mode = 'standalone'] = process.argv.slice(2);
if (!webK || !outDir) throw new Error('Specify an installed patched Web K checkout and an output directory');
if (!['standalone','integrated','integrated-file'].includes(mode)) throw new Error('Choose standalone, integrated or integrated-file');
const src = resolve(webK, 'src');
const root = import.meta.dirname;
const require = createRequire(resolve(webK, 'package.json'));
const {build} = await import(pathToFileURL(require.resolve('vite')));
const {default: solid} = await import(pathToFileURL(require.resolve('vite-plugin-solid')));
const lib = join(src, 'vendor/solid');
const aliases = {
  '@review-followups':mode !== 'standalone' ? 'followup-enabled.js' : 'followup-absent.js',
  '@config/modes':'modes.ts',
  '@lib/rootScope': 'root.js', '@lib/apiManagerProxy': 'cache.js',
  '@lib/solidjs/hotReloadGuardProvider': 'nav.js', '@components/appSelectPeers': 'picker.js',
  '@helpers/middleware': 'middleware.js'
};
// The bundler writes source directory names in region comments. Omit those labels
// so a reviewer rebuilding from another checkout gets identical asset hashes.
function stableRegionLabels() {
  return {
    name: 'stable-region-labels',
    renderChunk(code) {
      return code.replace(/^\/\/#region [^\r\n]+$/gm, '//#region');
    }
  };
}
await build({base: './', root, configFile: false, plugins: [solid(), stableRegionLabels()], resolve: {alias: [
  ...Object.entries(aliases).map(([find,file]) => ({find, replacement: join(root,file)})),
  {find: 'solid-js/web', replacement: join(lib,'web/dist/web.js')},
  {find: 'solid-js', replacement: join(lib,'dist/solid.js')},
  {find:'@lib/followUpLogout',replacement:join(src,'lib/followUpLogout.ts')},
  {find: '@components', replacement: join(src,'components')},
  {find: '@appManagers', replacement: join(src,'lib/appManagers')},
  {find: '@helpers', replacement: join(src,'helpers')}
]}, worker: {format:'es', plugins: () => [stableRegionLabels()]}, build: {outDir: resolve(outDir), emptyOutDir: false, minify: false,
    ...(mode === 'integrated-file' ? {modulePreload:false, cssCodeSplit:false, rolldownOptions:{output:{codeSplitting:false}}} : {})
  }});
