load('config.js');
function execute(url) {
    let target = parseUrl(url);
    if (!target) return Response.error("Link truyện không hợp lệ: " + url);

    let story = getJson("data/stories/" + target.slug + ".json");
    if (!story) return Response.error("Không tìm thấy truyện: " + target.slug);

    let arcTitles = {};
    (story.arcs || []).forEach(function (arc) {
        arcTitles[arc.id] = arc.title;
    });

    return Response.success(story.chapters.map(function (ch) {
        return {
            name: ch.title,
            url: chapterLink(story.slug, ch.number),
            description: arcTitles[ch.arc] || "",
            lock: false,
            pay: false
        };
    }));
}
