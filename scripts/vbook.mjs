// Công cụ cho extension vBook mylane/ (site My Lane — https://hoangsonle.github.io/truyen-hub).
//
//   node scripts/vbook.mjs test [--domain <url>]   Chạy các script trên runtime giả lập vBook, gọi site thật
//   node scripts/vbook.mjs build                   Kiểm cú pháp, đóng gói mylane/plugin.zip, cập nhật plugin.json (kho)
//
// Runtime giả lập chỉ mô phỏng phần extension dùng: fetch đồng bộ, Response, load('x.js'), hằng DOMAIN.
// Nó không thay được việc thử trên app; dùng để bắt lỗi dữ liệu/logic trước khi phát hành.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import zlib from 'node:zlib';
import { execFileSync } from 'node:child_process';

const ROOT_DIR = process.cwd();
const EXT_NAME = 'mylane';
const EXT_DIR = path.join(ROOT_DIR, EXT_NAME);
const SRC_DIR = path.join(EXT_DIR, 'src');
const REGISTRY_PATH = path.join(ROOT_DIR, 'plugin.json');
const RAW_BASE = `https://raw.githubusercontent.com/HoangSonLe/vbook-extensions/main/${EXT_NAME}`;

const manifest = JSON.parse(fs.readFileSync(path.join(EXT_DIR, 'plugin.json'), 'utf8'));

// Rhino của vBook không hỗ trợ các cú pháp này (xem runtime rules của vbook-extensions).
const FORBIDDEN_SYNTAX = [
  [/=>/, 'arrow function'],
  [/`/, 'template literal'],
  [/\?\.(?!\d)/, 'optional chaining'],
  [/\?\?/, 'nullish coalescing'],
  [/\.\.\.[A-Za-z_$[{]/, 'spread'],
  [/\basync\s+function\b|\bawait\s/, 'async/await'],
  [/\.flat(Map)?\(/, 'flat/flatMap'],
];

function scriptFiles() {
  return fs.readdirSync(SRC_DIR).filter((f) => f.endsWith('.js')).sort();
}

function checkSyntax() {
  const errors = [];
  for (const file of scriptFiles()) {
    const lines = fs.readFileSync(path.join(SRC_DIR, file), 'utf8').split(/\r?\n/);
    lines.forEach((line, i) => {
      const code = line.replace(/\/\/.*$/, '');
      for (const [re, name] of FORBIDDEN_SYNTAX) {
        if (re.test(code)) errors.push(`${file}:${i + 1}: ${name} — ${line.trim()}`);
      }
    });
  }
  for (const [key, file] of Object.entries(manifest.script)) {
    if (!fs.existsSync(path.join(SRC_DIR, file))) errors.push(`plugin.json script.${key}: thiếu src/${file}`);
  }
  return errors;
}

// ---------- runtime giả lập ----------

const fetchCache = new Map();

function syncFetch(url) {
  url = String(url);
  if (!fetchCache.has(url)) {
    const child =
      'fetch(process.argv[1]).then(async (r) => process.stdout.write(JSON.stringify({ status: r.status, type: r.headers.get("content-type") || "", body: await r.text() })))' +
      '.catch(() => process.stdout.write(JSON.stringify({ status: 504, type: "", body: "" })))';
    const out = execFileSync(process.execPath, ['-e', child, url], { maxBuffer: 64 * 1024 * 1024 });
    fetchCache.set(url, JSON.parse(out.toString('utf8')));
  }
  const res = fetchCache.get(url);
  return {
    status: res.status,
    ok: res.status >= 200 && res.status < 300,
    url,
    header: (name) => (name.toLowerCase() === 'content-type' ? res.type : ''),
    text: () => res.body,
    json: () => JSON.parse(res.body),
  };
}

function expandLoads(source) {
  return source.replace(/load\(\s*['"]([^'"]+)['"]\s*\)\s*;?/g, (_, file) => {
    const p = path.join(SRC_DIR, file);
    return fs.existsSync(p) ? fs.readFileSync(p, 'utf8') : '';
  });
}

function runScript(file, args, domain) {
  const logs = [];
  const log = (m) => logs.push(String(m));
  const context = vm.createContext({
    fetch: syncFetch,
    Response: {
      success: (data, data2) => JSON.stringify({ code: 0, data, data2 }),
      error: (data) => JSON.stringify({ code: 1, data }),
    },
    console: { log },
    Log: { log },
    __args: args.map(String),
  });
  const source =
    `const DOMAIN = ${JSON.stringify(domain)};\n` +
    `const __VBOOK_TEST = true;\n` +
    expandLoads(fs.readFileSync(path.join(SRC_DIR, file), 'utf8')) +
    '\n;__result = execute.apply(null, __args);';
  vm.runInContext(source, context, { filename: file });
  return { ...JSON.parse(context.__result), logs };
}

// ---------- test ----------

function runTests(domain) {
  let failed = 0;
  let passed = 0;
  const warnings = [];
  const check = (name, cond, detail = '') => {
    if (cond) {
      passed++;
      console.log(`  ✓ ${name}`);
    } else {
      failed++;
      console.log(`  ✗ ${name}${detail ? ` — ${detail}` : ''}`);
    }
  };
  const call = (file, ...args) => {
    const r = runScript(file, args, domain);
    if (r.code !== 0) console.log(`    ${file}(${args.map((a) => JSON.stringify(a)).join(', ')}) lỗi: ${r.data}`);
    return r;
  };
  const isItem = (it) => it.name && it.link && it.link.startsWith(domain) && typeof it.cover === 'string';

  console.log(`[vbook:test] domain = ${domain}`);
  const catalog = syncFetch(`${domain}/data/catalog.json`).json();
  const stories = catalog.stories;

  console.log('home / list');
  const home = call(manifest.script.home);
  check('home trả về tab', home.code === 0 && home.data.length > 0);
  for (const tab of home.data) {
    check(`tab "${tab.title}" trỏ tới script có thật`, fs.existsSync(path.join(SRC_DIR, tab.script)));
    const list = call(tab.script, tab.input, '');
    check(`tab "${tab.title}": ${list.data?.length ?? 0} truyện, data2 là chuỗi`, list.code === 0 && list.data.every(isItem) && typeof list.data2 === 'string');
  }
  const latest = call('list.js', 'latest', '');
  check('"Mới cập nhật" đủ số truyện trong catalog', latest.data.length === Math.min(stories.length, 20));

  console.log('genre');
  const genres = call(manifest.script.genre);
  check(`genre: ${genres.data?.length ?? 0} thể loại`, genres.code === 0 && genres.data.length === catalog.genres.length);
  for (const g of genres.data) {
    const list = call(g.script, g.input, '');
    check(`thể loại "${g.title}" có truyện`, list.code === 0 && list.data.length > 0);
  }

  console.log('search');
  for (const story of stories) {
    const plain = story.title.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/gi, 'd').toLowerCase();
    for (const q of [story.title, plain, story.author]) {
      const r = call(manifest.script.search, q, '');
      check(`tìm "${q}" ra ${story.slug}`, r.code === 0 && r.data.some((it) => it.link.endsWith(`/truyen/${story.slug}`)));
    }
  }
  const none = call(manifest.script.search, 'zzzz-khong-co-truyen-nay', '');
  check('tìm chuỗi vô nghĩa trả về rỗng', none.code === 0 && none.data.length === 0 && none.data2 === '');

  const regexp = new RegExp(`^(?:${manifest.metadata.regexp.replace(/^\(\?i\)/, '')})$`, 'i');
  // regexp chỉ nhận host thật; bỏ qua khi test với domain khác (localhost...).
  const checkRegexp = domain === manifest.metadata.source.replace(/\/+$/, '');

  for (const summary of stories) {
    const link = latest.data.find((it) => it.link.endsWith(`/truyen/${summary.slug}`))?.link;
    console.log(`truyện ${summary.slug}`);
    check('có trong danh sách', Boolean(link));
    if (!link) continue;
    if (checkRegexp) check('regexp khớp link truyện', regexp.test(link));

    const detail = call(manifest.script.detail, link);
    check('detail đủ trường', detail.code === 0 && detail.data.name === summary.title && detail.data.author && detail.data.description && detail.data.url === link);
    check('genres là object { title, input, script }', detail.data.genres.every((g) => g.title && g.input && g.script));
    for (const s of detail.data.suggests) {
      check(`gợi ý "${s.title}" chạy được`, call(s.script, s.input, '').code === 0);
    }

    const cover = syncFetch(detail.data.cover);
    if (!cover.ok || !/^image\/(png|jpe?g|webp)/.test(cover.header('content-type'))) {
      warnings.push(`bìa ${detail.data.cover} → HTTP ${cover.status} ${cover.header('content-type')} (cần file PNG cạnh SVG và đã deploy)`);
    }

    const toc = call(manifest.script.toc, link);
    const chapters = toc.data || [];
    check(`toc: ${chapters.length} chương = chapterCount ${summary.chapterCount}`, toc.code === 0 && chapters.length === summary.chapterCount);
    check('url chương không trùng', new Set(chapters.map((c) => c.url)).size === chapters.length);
    if (chapters.length) {
      if (checkRegexp) check('regexp khớp link chương', regexp.test(chapters[0].url));
      const viaChapter = call(manifest.script.detail, chapters[0].url);
      check('detail nhận cả link chương', viaChapter.code === 0 && viaChapter.data.url === link);
    }

    let empty = 0;
    let chars = 0;
    for (const ch of chapters) {
      const r = call(manifest.script.chap, ch.url);
      if (r.code !== 0 || !r.data || r.data2 !== ch.name || /<p>\s*<\/p>/.test(r.data)) empty++;
      else chars += r.data.replace(/<[^>]+>/g, '').length;
    }
    check(`chap: ${chapters.length - empty}/${chapters.length} chương có nội dung (${chars.toLocaleString('vi-VN')} ký tự)`, empty === 0);
  }

  const bad = call(manifest.script.chap, `${domain}/#/doc/khong-ton-tai/1`);
  check('chương không tồn tại trả Response.error', bad.code === 1);

  for (const w of warnings) console.log(`  ! ${w}`);
  console.log(`[vbook:test] ${passed} đạt, ${failed} lỗi, ${warnings.length} cảnh báo`);
  return failed === 0;
}

// ---------- build ----------

// ZIP tối giản (deflate, mtime cố định) để build lại cùng nội dung không đổi file.
function buildZip(entries) {
  const DOS_TIME = 0;
  const DOS_DATE = ((2026 - 1980) << 9) | (1 << 5) | 1;
  const locals = [];
  const centrals = [];
  let offset = 0;
  for (const { name, data } of entries) {
    const nameBuf = Buffer.from(name, 'utf8');
    const compressed = zlib.deflateRawSync(data, { level: 9 });
    const crc = zlib.crc32(data);
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4);
    local.writeUInt16LE(0x0800, 6);
    local.writeUInt16LE(8, 8);
    local.writeUInt16LE(DOS_TIME, 10);
    local.writeUInt16LE(DOS_DATE, 12);
    local.writeUInt32LE(crc, 14);
    local.writeUInt32LE(compressed.length, 18);
    local.writeUInt32LE(data.length, 22);
    local.writeUInt16LE(nameBuf.length, 26);
    local.writeUInt16LE(0, 28);
    const central = Buffer.alloc(46);
    central.writeUInt32LE(0x02014b50, 0);
    central.writeUInt16LE(20, 4);
    central.writeUInt16LE(20, 6);
    central.writeUInt16LE(0x0800, 8);
    central.writeUInt16LE(8, 10);
    central.writeUInt16LE(DOS_TIME, 12);
    central.writeUInt16LE(DOS_DATE, 14);
    central.writeUInt32LE(crc, 16);
    central.writeUInt32LE(compressed.length, 20);
    central.writeUInt32LE(data.length, 24);
    central.writeUInt16LE(nameBuf.length, 28);
    central.writeUInt32LE(offset, 42);
    locals.push(local, nameBuf, compressed);
    centrals.push(central, nameBuf);
    offset += local.length + nameBuf.length + compressed.length;
  }
  const cd = Buffer.concat(centrals);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(entries.length, 8);
  end.writeUInt16LE(entries.length, 10);
  end.writeUInt32LE(cd.length, 12);
  end.writeUInt32LE(offset, 16);
  return Buffer.concat([...locals, cd, end]);
}

function build() {
  const errors = checkSyntax();
  if (errors.length) {
    console.error('[vbook:build] Cú pháp Rhino không hỗ trợ:\n' + errors.join('\n'));
    process.exit(1);
  }

  const entries = [{ name: 'plugin.json', data: fs.readFileSync(path.join(EXT_DIR, 'plugin.json')) }];
  if (fs.existsSync(path.join(EXT_DIR, 'icon.png'))) {
    entries.push({ name: 'icon.png', data: fs.readFileSync(path.join(EXT_DIR, 'icon.png')) });
  }
  for (const file of scriptFiles()) {
    entries.push({ name: `src/${file}`, data: fs.readFileSync(path.join(SRC_DIR, file)) });
  }
  fs.writeFileSync(path.join(EXT_DIR, 'plugin.zip'), buildZip(entries));

  const meta = manifest.metadata;
  const registry = {
    metadata: { author: meta.author, description: 'Kho extension vBook của My Lane' },
    data: [
      {
        name: meta.name,
        author: meta.author,
        path: `${RAW_BASE}/plugin.zip`,
        version: meta.version,
        source: meta.source,
        icon: `${RAW_BASE}/icon.png`,
        description: meta.description,
        type: meta.type,
        locale: 'vi_VN',
      },
    ],
  };
  fs.writeFileSync(REGISTRY_PATH, JSON.stringify(registry, null, 2) + '\n', 'utf8');

  console.log(`[vbook:build] plugin.zip (${entries.length} file), version ${meta.version}`);
}

const [command, ...rest] = process.argv.slice(2);
if (command === 'build') {
  build();
} else if (command === 'test') {
  const errors = checkSyntax();
  if (errors.length) {
    console.error('Cú pháp Rhino không hỗ trợ:\n' + errors.join('\n'));
    process.exit(1);
  }
  const i = rest.indexOf('--domain');
  const domain = (i !== -1 ? rest[i + 1] : manifest.config.DOMAIN.default).replace(/\/+$/, '');
  process.exit(runTests(domain) ? 0 : 1);
} else {
  console.log('Dùng: node scripts/vbook.mjs <test|build> [--domain <url>]');
  process.exit(1);
}
