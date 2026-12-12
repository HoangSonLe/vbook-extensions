load('config.js');
// List script của tab home / thể loại / gợi ý. input:
//   "latest" | "featured" | "ongoing" | "completed" | "genre:<tên>" | "tag:<tên>" | "author:<tên>" | "except:<slug>"
function execute(input, page) {
    let catalog = getJson("data/catalog.json");
    if (!catalog) return Response.error("Không tải được danh sách truyện");

    input = String(input || "latest");
    let sep = input.indexOf(":");
    let kind = sep === -1 ? input : input.substring(0, sep);
    let value = sep === -1 ? "" : input.substring(sep + 1);

    let stories = catalog.stories.slice();
    stories = stories.filter(function (s) {
        if (kind === "featured") return s.featured;
        if (kind === "ongoing") return s.status !== "completed";
        if (kind === "completed") return s.status === "completed";
        if (kind === "genre") return (s.genres || []).indexOf(value) !== -1;
        if (kind === "tag") return (s.tags || []).indexOf(value) !== -1;
        if (kind === "author") return s.author === value;
        if (kind === "except") return s.slug !== value;
        return true;
    });

    stories.sort(function (a, b) {
        return String(b.updatedAt).localeCompare(String(a.updatedAt));
    });

    return pageOf(stories, page);
}
