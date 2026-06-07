import { cp, mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import { join, relative } from "node:path";

const TEMPLATE_ROOT = "templates/store-template";
const STORES_ROOT = "stores";

/**
 * 1. Copy the Next.js template into stores/{storeName}
 * 2. Customize config + interpolate placeholders for the niche/product
 */
export async function copyAndCustomizeStore(storeName, niche, product) {
  const dest = join(STORES_ROOT, storeName);
  await mkdir(STORES_ROOT, { recursive: true });
  await cp(TEMPLATE_ROOT, dest, { recursive: true, force: true });
  await customizeStore(storeName, niche, product);
  return dest;
}

/** Replace DEFAULT_NICHE / DEFAULT_PRODUCT across all store text files. */
export async function customizeStore(storeName, niche, product) {
  const root = join(STORES_ROOT, storeName);
  const replacements = {
    DEFAULT_NICHE: niche,
    DEFAULT_PRODUCT: product,
    "{{STORE_NAME}}": titleCase(niche),
    "{{NICHE}}": niche,
    "{{STORE_ID}}": storeName,
    "{{TAGLINE}}": `Premium ${product} for ${niche} lovers.`,
  };

  const files = await collectFiles(root, root);
  for (const rel of files) {
    const full = join(root, rel);
    let content = await readFile(full, "utf8");
    let changed = false;
    for (const [from, to] of Object.entries(replacements)) {
      if (content.includes(from)) {
        content = content.split(from).join(to);
        changed = true;
      }
    }
    if (changed) await writeFile(full, content, "utf8");
  }
}

async function collectFiles(dir, base) {
  const out = [];
  const entries = await readdir(dir, { withFileTypes: true });
  for (const e of entries) {
    const full = join(dir, e.name);
    if (e.isDirectory()) {
      if (e.name === "node_modules" || e.name === ".next") continue;
      out.push(...(await collectFiles(full, base)));
    } else if (isTextFile(e.name)) {
      out.push(relative(base, full));
    }
  }
  return out;
}

function isTextFile(name) {
  return /\.(js|jsx|ts|tsx|json|md|html|css|txt|mjs|cjs)$/i.test(name);
}

function titleCase(s) {
  return s.replace(/\b\w/g, (c) => c.toUpperCase());
}
