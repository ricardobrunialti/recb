// Gera os ícones PNG do app a partir de app/public/icones/icone.svg (usa o Chromium do Playwright).
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const svg = readFileSync('app/public/icones/icone.svg', 'utf8');

const navegador = await chromium.launch();
const pagina = await navegador.newPage();
for (const [arquivo, tamanho, margem] of [
  ['icone-192.png', 192, 0],
  ['icone-512.png', 512, 0],
  ['icone-maskable-512.png', 512, 0.12],
]) {
  await pagina.setViewportSize({ width: tamanho, height: tamanho });
  const pad = Math.round(tamanho * margem);
  await pagina.setContent(
    `<html><body style="margin:0;background:${margem ? '#1f6feb' : 'transparent'}">` +
      `<div style="padding:${pad}px;width:${tamanho}px;height:${tamanho}px;box-sizing:border-box">` +
      svg.replace('<svg ', '<svg width="100%" height="100%" ') +
      '</div></body></html>',
  );
  await pagina.screenshot({ path: `app/public/icones/${arquivo}`, omitBackground: !margem });
  console.log('gerado', arquivo);
}
await navegador.close();
