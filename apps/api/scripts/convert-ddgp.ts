import { existsSync, mkdirSync, readFileSync, rmSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { execFileSync } from "node:child_process";
import { convert, prepareOptions } from "@humanities/greek-conversion/core";
import { greekReader } from "@humanities/greek-conversion/greek";
import { transliterationWriter } from "@humanities/greek-conversion/transliteration";
import { toBaillySearchKey } from "../src/searchKey.ts";

interface DdgpEntry {
  id: string;
  gchar: string;
  gword: string;
  pdesc: string;
}

const rawPath = resolve(process.argv[2] ?? "database/raw/ddgp3x_entry.json");
const rawDbPath = resolve("database/ddgp-base.db");
const finalDbPath = resolve("database/bailly-rev6.db");

if (!existsSync(rawPath)) {
  console.error(`❌ Arquivo não encontrado: ${rawPath}`);
  process.exit(1);
}

console.info(`📖 Lendo ${rawPath}...`);
const parsed = JSON.parse(readFileSync(rawPath, "utf8"));
const entries: DdgpEntry[] = Array.isArray(parsed)
  ? parsed
  : Object.values(parsed);

console.info(`✅ ${entries.length.toLocaleString("pt-BR")} verbetes carregados.`);

// Mesmas opções de URI definidas em apps/api/src/greek.ts
const URI_OPTIONS = prepareOptions({
  diacritics: { all: "remove", roughBreathing: "preserve" },
  transliteration: { upsilon: "u", longVowels: "circumflex" }
});

function extractHeadword(gword: string): string {
  // Remove informações gramaticais após vírgula, parênteses ou números de homônimo
  // Ex: "κόρευμα, ατος (τό)" -> "κόρευμα" | "κόρος 1" -> "κόρος"
  const clean = gword
    .normalize("NFC")
    .split(",")[0]
    .split("(")[0]
    .replace(/\d+$/g, "")
    .trim();
  return clean || gword.normalize("NFC").trim();
}

function makeBaseUri(headword: string, fallbackId: string): string {
  try {
    const transliterated = convert(
      headword.replace(/^[*\-‐‑‒–—]+/, ""),
      greekReader,
      transliterationWriter,
      URI_OPTIONS
    )
      .toLowerCase()
      .replace(/[^a-z0-9âêîôûāēīōū'-]+/g, "-")
      .replace(/^-+|-+$/g, "");
    return transliterated || `entry-${fallbackId}`;
  } catch {
    return `entry-${fallbackId}`;
  }
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

interface AbrevInfo {
  descricao: string;
  tipo: string;
}

const abrevPath = resolve("database/raw/abrev.json");
const abrevMap: Record<string, AbrevInfo> = existsSync(abrevPath)
  ? JSON.parse(readFileSync(abrevPath, "utf8"))
  : {};

function escapeAttr(text: string): string {
  return escapeHtml(text).replace(/'/g, "&#39;");
}

// Ordena as chaves da maior para a menor para evitar casamento parcial (ex: "pós-hom." antes de "hom.")
const abrevKeys = Object.keys(abrevMap).sort((a, b) => b.length - a.length);
const abrevRegex = abrevKeys.length
  ? new RegExp(
      `(?<![\\p{L}\\p{N}_])(${abrevKeys
        .map((k) => k.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))
        .join("|")})(?![\\p{L}\\p{N}_])`,
      "gu"
    )
  : null;

function annotateLine(rawLine: string): string {
  let html = escapeHtml(rawLine);

  // Destaca blocos etimológicos entre colchetes [...] ou parênteses angulares 〈...〉
  html = html.replace(/(\[[^\]]+\]|〈[^〉]+〉)/g, '<span class="etimo">$1</span>');

  // Marca abreviaturas de autores (.autor-sc) e gramaticais/culturais (.abrev)
  if (abrevRegex) {
    html = html.replace(abrevRegex, (match) => {
      const info = abrevMap[match] ?? abrevMap[match.toLowerCase()];
      if (!info) return match;
      const cls = info.tipo === "Nome de Autores e Obras" ? "autor-sc" : "abrev";
      return `<span class="${cls}" title="${escapeAttr(info.descricao)}">${match}</span>`;
    });
  }

  return html;
}

function formatPdescToHtml(pdesc: string): string {
  const normalized = pdesc.normalize("NFC").trim();
  if (!normalized) return "";

  const paragraphs = normalized
    .split(/\r?\n\s*\r?\n/)
    .map((block) => block.trim())
    .filter(Boolean);

  return paragraphs
    .map((block) => {
      const rawLines = block
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter(Boolean);

      // Se o bloco começa com seção ♦ (ex: "♦ méd."), renderiza como .ddgp-sec
      if (rawLines.length > 0 && rawLines[0].startsWith("♦")) {
        const secHtml = `<div class="ddgp-sec">${annotateLine(rawLines[0])}</div>`;
        if (rawLines.length === 1) return secHtml;
        const restHtml = rawLines.slice(1).map(annotateLine).join("<br>");
        return `${secHtml}<p>${restHtml}</p>`;
      }

      return `<p>${rawLines.map(annotateLine).join("<br>")}</p>`;
    })
    .join("\n");
}

function makePlainText(pdesc: string): string {
  return pdesc
    .normalize("NFC")
    .replace(/\r?\n+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function makeExcerpt(plainText: string, maxLen = 180): string {
  if (plainText.length <= maxLen) return plainText;
  const cut = plainText.slice(0, maxLen);
  const lastSpace = cut.lastIndexOf(" ");
  return `${(lastSpace > 80 ? cut.slice(0, lastSpace) : cut).trim()}…`;
}

// Ordena por ID numérico (mantendo a ordem alfabética do DDGP)
entries.sort((a, b) => Number(a.id) - Number(b.id));

// Conta ocorrências de cada URI base para tratar homônimos (#1, #2...)
const baseUris = entries.map((e) => makeBaseUri(extractHeadword(e.gword), e.id));
const uriTotals = new Map<string, number>();
for (const u of baseUris) {
  uriTotals.set(u, (uriTotals.get(u) ?? 0) + 1);
}

mkdirSync(dirname(rawDbPath), { recursive: true });
rmSync(rawDbPath, { force: true });

const db = new DatabaseSync(rawDbPath);
db.exec(`
  PRAGMA journal_mode = OFF;
  PRAGMA synchronous = OFF;

  CREATE TABLE bailly (
    orderedID INTEGER PRIMARY KEY,
    word TEXT NOT NULL,
    uri TEXT NOT NULL UNIQUE,
    searchable TEXT NOT NULL,
    searchableCaseInsensitive TEXT NOT NULL,
    searchableAtonic TEXT NOT NULL,
    searchableAtonicCaseInsensitive TEXT NOT NULL,
    htmlDefinition TEXT NOT NULL,
    definition TEXT NOT NULL,
    htmlExcerpt TEXT NOT NULL,
    excerpt TEXT NOT NULL
  );
`);

const insert = db.prepare(`
  INSERT INTO bailly (
    orderedID, word, uri,
    searchable, searchableCaseInsensitive,
    searchableAtonic, searchableAtonicCaseInsensitive,
    htmlDefinition, definition, htmlExcerpt, excerpt
  ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
`);

const uriSeen = new Map<string, number>();

db.exec("BEGIN");
for (let i = 0; i < entries.length; i++) {
  const item = entries[i];
  const orderedID = i + 1;
  const displayWord = item.gword.normalize("NFC").trim();
  const headword = extractHeadword(displayWord);

  const baseUri = baseUris[i];
  const total = uriTotals.get(baseUri) ?? 1;
  const count = (uriSeen.get(baseUri) ?? 0) + 1;
  uriSeen.set(baseUri, count);
  const uri = total > 1 ? `${baseUri}_(${count})` : baseUri;

  const searchable = toBaillySearchKey(headword, {
    caseSensitive: true,
    diacriticSensitive: true
  });
  const searchableCaseInsensitive = toBaillySearchKey(headword, {
    caseSensitive: false,
    diacriticSensitive: true
  });
  const searchableAtonic = toBaillySearchKey(headword, {
    caseSensitive: true,
    diacriticSensitive: false
  });
  const searchableAtonicCaseInsensitive = toBaillySearchKey(headword, {
    caseSensitive: false,
    diacriticSensitive: false
  });

  const htmlDefinition = formatPdescToHtml(item.pdesc);
  const definition = makePlainText(item.pdesc);
  const excerpt = makeExcerpt(definition);
  const htmlExcerpt = `<p>${escapeHtml(excerpt)}</p>`;

  insert.run(
    orderedID,
    displayWord,
    uri,
    searchable,
    searchableCaseInsensitive,
    searchableAtonic,
    searchableAtonicCaseInsensitive,
    htmlDefinition,
    definition,
    htmlExcerpt,
    excerpt
  );
}
db.exec("COMMIT");

db.exec(`
  CREATE INDEX ix_bailly_uri ON bailly(uri);
  CREATE INDEX ix_bailly_searchable ON bailly(searchable, orderedID);
  CREATE INDEX ix_bailly_searchableCaseInsensitive ON bailly(searchableCaseInsensitive, orderedID);
  CREATE INDEX ix_bailly_searchableAtonic ON bailly(searchableAtonic, orderedID);
  CREATE INDEX ix_bailly_searchableAtonicCaseInsensitive ON bailly(searchableAtonicCaseInsensitive, orderedID);
`);
db.close();

console.info(`⚙️  Derivando índices rápidos (scripts/db_derive.ts)...`);
execFileSync("node", ["scripts/db_derive.ts", rawDbPath, finalDbPath], {
  stdio: "inherit"
});

rmSync(rawDbPath, { force: true });
console.info(`🎉 Banco pronto em: ${finalDbPath}`);
