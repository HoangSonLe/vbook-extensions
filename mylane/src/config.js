// Site là SPA tĩnh (HashRouter): mọi dữ liệu nằm trong data/*.json do scripts/build-content.mjs sinh ra.
//   data/catalog.json                  -> danh sách truyện + thể loại
//   data/stories/<slug>.json           -> chi tiết truyện + mục lục
//   data/chapters/<slug>/<number>.json -> nội dung chương (mảng đoạn văn đã render HTML)
const DEFAULT_BASE_URL = "https://hoangsonle.github.io/truyen-hub";
let BASE_URL = DEFAULT_BASE_URL;
try {
    if (DOMAIN) BASE_URL = DOMAIN.replace(/\/+$/, "");
} catch (error) {
}

// URL Cloudflare Worker đếm lượt đọc (xem truyen-hub/worker/README.md).
// Để trống sẽ đọc trực tiếp từ GitHub Pages như cũ.
let VIEWS_API = "https://truyen-hub-views.companywork1801.workers.dev";

const PAGE_SIZE = 20;

function viewsApiBase() {
    try {
        if (typeof __VBOOK_TEST !== "undefined" && __VBOOK_TEST) return "";
    } catch (error) {
    }
    if (BASE_URL !== DEFAULT_BASE_URL) return "";
    return String(VIEWS_API || "").trim().replace(/\/+$/, "");
}

function getJsonUrl(fullUrl) {
    try {
        let response = fetch(fullUrl);
        if (!response.ok) return null;
        return JSON.parse(response.text());
    } catch (error) {
        return null;
    }
}

function getStoryViews(slug) {
    let api = viewsApiBase();
    if (!api) return null;
    return getJsonUrl(api + "/views/" + encodeURIComponent(slug));
}

function getJson(path) {
    return getJsonUrl(BASE_URL + "/" + path.replace(/^\/+/, ""));
}

function storyLink(slug) {
    return BASE_URL + "/#/truyen/" + slug;
}

function chapterLink(slug, number) {
    return BASE_URL + "/#/doc/" + slug + "/" + number;
}

// Nhận link web (#/truyen/<slug>, #/doc/<slug>/<n>) lẫn link JSON (data/stories|chapters/...).
function parseUrl(url) {
    url = String(url || "");
    let m = url.match(/#\/doc\/([^\/?#]+)\/(\d+)/) || url.match(/data\/chapters\/([^\/?#]+)\/(\d+)\.json/);
    if (m) return { slug: decodeURIComponent(m[1]), number: parseInt(m[2], 10) };
    m = url.match(/#\/truyen\/([^\/?#]+)/) || url.match(/data\/stories\/([^\/?#]+)\.json/);
    if (m) return { slug: decodeURIComponent(m[1]), number: 0 };
    return null;
}

// Bìa gốc là SVG; app không chắc giải mã được SVG nên dùng bản PNG cùng tên đặt cạnh nó.
function coverUrl(path) {
    if (!path) return "";
    let url = path.indexOf("http") === 0 ? path : BASE_URL + "/" + path.replace(/^\.?\/+/, "");
    return url.replace(/\.svg$/i, ".png");
}

function statusLabel(status) {
    if (status === "completed") return "Hoàn thành";
    if (status === "hiatus") return "Tạm ngưng";
    return "Đang ra";
}

function formatNumber(n) {
    return String(n || 0).replace(/\B(?=(\d{3})+(?!\d))/g, ".");
}

function toItem(story) {
    let latest = story.latestChapter ? story.latestChapter.title : "Chưa có chương";
    return {
        name: story.title,
        link: storyLink(story.slug),
        cover: coverUrl(story.cover),
        description: story.author + " · " + latest,
        tag: statusLabel(story.status)
    };
}

// Bỏ dấu tiếng Việt để tìm kiếm không phân biệt dấu.
function foldText(text) {
    return String(text || "").toLowerCase()
        .replace(/[àáạảãâầấậẩẫăằắặẳẵ]/g, "a")
        .replace(/[èéẹẻẽêềếệểễ]/g, "e")
        .replace(/[ìíịỉĩ]/g, "i")
        .replace(/[òóọỏõôồốộổỗơờớợởỡ]/g, "o")
        .replace(/[ùúụủũưừứựửữ]/g, "u")
        .replace(/[ỳýỵỷỹ]/g, "y")
        .replace(/đ/g, "d")
        .replace(/\s+/g, " ")
        .trim();
}

function pageOf(items, page) {
    let p = Math.max(1, parseInt(page, 10) || 1);
    let start = (p - 1) * PAGE_SIZE;
    let slice = items.slice(start, start + PAGE_SIZE);
    let next = start + PAGE_SIZE < items.length ? String(p + 1) : "";
    return Response.success(slice.map(toItem), next);
}
