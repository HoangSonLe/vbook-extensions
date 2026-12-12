load('config.js');
// Site không có API tìm kiếm: lọc catalog.json theo tên, tác giả, thể loại, tag, văn án (không phân biệt dấu).
function execute(query, page) {
    let catalog = getJson("data/catalog.json");
    if (!catalog) return Response.error("Không tải được danh sách truyện");

    let words = foldText(query).split(" ").filter(function (w) { return w.length > 0; });

    let scored = [];
    catalog.stories.forEach(function (s) {
        let title = foldText(s.title + " " + (s.subtitle || ""));
        let meta = foldText([s.author].concat(s.genres || [], s.tags || []).join(" "));
        let body = foldText(s.synopsis);
        let score = 0;
        for (let i = 0; i < words.length; i++) {
            let w = words[i];
            if (title.indexOf(w) !== -1) score += 3;
            else if (meta.indexOf(w) !== -1) score += 2;
            else if (body.indexOf(w) !== -1) score += 1;
            else return;
        }
        scored.push({ story: s, score: score });
    });

    scored.sort(function (a, b) {
        if (a.score !== b.score) return b.score - a.score;
        return String(b.story.updatedAt).localeCompare(String(a.story.updatedAt));
    });

    return pageOf(scored.map(function (x) { return x.story; }), page);
}
