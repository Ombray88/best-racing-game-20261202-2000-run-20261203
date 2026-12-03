import { cpSync, mkdirSync, writeFileSync, readdirSync, statSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';

try {
  mkdirSync(outDir, { recursive: true });
  
  // Copy game/ and screenshots/ to outDir (paths resolved from this file,
  // so the program works from any working directory).
  mkdirSync(join(outDir, 'screenshots'), { recursive: true });
  try {
    cpSync(join(here, 'game'), join(outDir, 'game'), { recursive: true });
  } catch (e) {
    // ignore if missing, buildDossier will report
  }
  try {
    cpSync(join(here, 'screenshots'), join(outDir, 'screenshots'), { recursive: true });
  } catch (e) {
    // ignore if missing
  }

  const dossierBytes = buildDossier(outDir, {
    text_max_bytes: 163840,
    screenshots: { max: 4, max_bytes: 262144 },
    game_max_files: 993,
    game_max_bytes: 50331648,
    game_path_max_bytes: 1000,
  });

  writeFileSync(join(outDir, 'dossier.json'), dossierBytes);
  console.log('Dossier built successfully.');
} catch (err) {
  if (err instanceof DossierError) {
    console.error(`DossierError [${err.limit || 'refusal'}]: ${err.message}`);
    // Walk tree and print stats as requested
    walkAndPrintStats(outDir);
  } else {
    console.error('Error building dossier:', err);
    walkAndPrintStats(outDir);
  }
  process.exit(1);
}

function walkAndPrintStats(dir: string) {
  console.log('--- Tree Diagnostics ---');
  try {
    const gameDir = join(dir, 'game');
    let fileCount = 0;
    let totalBytes = 0;
    let indexHtmlSize = 0;

    function scan(d: string) {
      const entries = readdirSync(d, { withFileTypes: true });
      for (const entry of entries) {
        const full = join(d, entry.name);
        if (entry.isDirectory()) {
          scan(full);
        } else if (entry.isFile()) {
          fileCount++;
          const st = statSync(full);
          totalBytes += st.size;
          if (entry.name === 'index.html' && d.endsWith('game')) {
            indexHtmlSize = st.size;
          }
        }
      }
    }

    if (statSync(gameDir).isDirectory()) {
      scan(gameDir);
    }
    console.log(`game/ files/dirs count: ${fileCount}, total bytes: ${totalBytes}, index.html size: ${indexHtmlSize}`);
  } catch (e) {
    console.log('game/ directory not inspectable:', (e as Error).message);
  }

  try {
    const shotDir = join(dir, 'screenshots');
    const shots = readdirSync(shotDir);
    console.log(`screenshots/ found: ${shots.length} files`);
    for (const s of shots) {
      const full = join(shotDir, s);
      const st = statSync(full);
      const buf = readFileSync(full);
      const magic = buf.subarray(0, 8).toString('hex');
      console.log(`  - ${s}: size=${st.size}, magic=${magic}`);
    }
  } catch (e) {
    console.log('screenshots/ directory not inspectable:', (e as Error).message);
  }
}
