load('config.js');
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

    let html = chapter.paragraphs.map(function (p) {
        if (p.type === "scene-break") return "<p style=\"text-align:center\">* * *</p>";
        if (p.type === "quote" || p.type === "heading") return p.html;
        return "<p>" + p.html + "</p>";
    }).join("\n");

    return Response.success(html, chapter.title);
}
