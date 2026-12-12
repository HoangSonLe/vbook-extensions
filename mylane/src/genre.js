load('config.js');
function execute() {
    let catalog = getJson("data/catalog.json");
    if (!catalog) return Response.error("Không tải được danh sách thể loại");

    return Response.success((catalog.genres || []).map(function (genre) {
        return { title: genre, input: "genre:" + genre, script: "list.js" };
    }));
}
