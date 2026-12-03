// Faz o Node importar arquivos .txt como texto, igual ao Cloudflare (só para testes locais).
import { register } from 'node:module';
register('data:text/javascript,' + encodeURIComponent(`
  import { readFile } from 'node:fs/promises';
  export async function load(url, ctx, next) {
    if (url.endsWith('.txt')) {
      const text = await readFile(new URL(url), 'utf8');
      return { format: 'module', shortCircuit: true, source: 'export default ' + JSON.stringify(text) + ';' };
    }
    return next(url, ctx);
  }
`));
