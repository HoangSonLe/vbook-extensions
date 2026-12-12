function execute() {
    return Response.success([
        { title: "Mới cập nhật", input: "latest", script: "list.js" },
        { title: "Nổi bật", input: "featured", script: "list.js" },
        { title: "Đang ra", input: "ongoing", script: "list.js" },
        { title: "Hoàn thành", input: "completed", script: "list.js" }
    ]);
}
