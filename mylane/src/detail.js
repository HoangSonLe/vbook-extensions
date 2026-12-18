load('config.js');
function execute(url) {
    let target = parseUrl(url);
    if (!target) return Response.error("Link truyện không hợp lệ: " + url);

    let story = getJson("data/stories/" + target.slug + ".json");
    if (!story) return Response.error("Không tìm thấy truyện: " + target.slug);

    let latest = story.chapters.length > 0 ? story.chapters[story.chapters.length - 1] : null;
    let info = [
        "Tác giả: " + story.author,
        "Tình trạng: " + statusLabel(story.status),
        "Số chương: " + story.chapterCount,
        "Số chữ: " + formatNumber(story.totalWords),
        "Cập nhật: " + story.updatedAt
    ];
    let viewData = getStoryViews(target.slug);
    if (viewData && typeof viewData.total === "number") {
        info.splice(4, 0, "Lượt đọc: " + formatNumber(viewData.total));
    }
    if (latest) info.push("Mới nhất: " + latest.title);

    let description = story.synopsis || "";
    if (story.subtitle) description = story.subtitle + "\n\n" + description;

    let chips = (story.genres || []).map(function (g) {
        return { title: g, input: "genre:" + g, script: "list.js" };
    }).concat((story.tags || []).map(function (t) {
        return { title: "#" + t, input: "tag:" + t, script: "list.js" };
    }));

    return Response.success({
        name: story.title,
        author: story.author,
        cover: coverUrl(story.cover),
        description: description.replace(/\n/g, "<br>"),
        detail: info.join("<br>"),
        url: storyLink(story.slug),
        type: "novel",
        format: "novel",
        ongoing: story.status !== "completed",
        nsfw: false,
        locale: "vi",
        genres: chips,
        suggests: [
            { title: "Cùng tác giả", input: "author:" + story.author, script: "list.js" },
            { title: "Truyện khác", input: "except:" + story.slug, script: "list.js" }
        ]
    });
}
