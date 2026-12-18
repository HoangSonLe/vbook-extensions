load('config.js');

function escapeHtml(text) {
    return String(text || "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;");
}

function formatQuoteHtml(html) {
    let raw = String(html || "").trim();
    if (!raw) return "";
    if (/^<blockquote[\s>]/i.test(raw)) return raw;
    if (/<p[\s>]/i.test(raw)) {
        let italicized = raw
            .replace(/<p(?:\s[^>]*)?>/gi, function (tag) { return tag + "<i>"; })
            .replace(/<\/p>/gi, "</i></p>");
        return "<blockquote>" + italicized + "</blockquote>";
    }
    return "<blockquote><p><i>" + raw + "</i></p></blockquote>";
}

// Mỗi đoạn trong JSON đã có `html` (inline markdown đã render); quote/heading là HTML khối hoàn chỉnh.
function execute(url) {
    let target = parseUrl(url);
    if (!target || !target.number) return Response.error("Link chương không hợp lệ: " + url);

    let chapter = null;
    let api = viewsApiBase();
    if (api) {
        chapter = getJsonUrl(api + "/vbook/chapters/" + encodeURIComponent(target.slug) + "/" + target.number + ".json");
    }
    if (!chapter) {
        chapter = getJson("data/chapters/" + target.slug + "/" + target.number + ".json");
    }
    if (!chapter) return Response.error("Không tìm thấy chương " + target.number);

    let blocks = [];
    if (chapter.timeline && String(chapter.timeline).trim()) {
        blocks.push("<p><i>" + escapeHtml(String(chapter.timeline).trim()) + "</i></p>");
    }

    for (let i = 0; i < chapter.paragraphs.length; i++) {
        let p = chapter.paragraphs[i];
        if (p.type === "scene-break") {
            blocks.push("<p style=\"text-align:center\">* * *</p>");
        } else if (p.type === "quote") {
            let q = formatQuoteHtml(p.html);
            if (q) blocks.push(q);
        } else if (p.type === "heading") {
            blocks.push(p.html);
        } else {
            blocks.push("<p>" + p.html + "</p>");
        }
    }

    return Response.success(blocks.join("\n"), chapter.title);
}
