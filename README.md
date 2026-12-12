# vBook Extensions — HoangSonLe

Kho extension cho app đọc truyện [vBook](https://github.com/darkrai9x/vbook-extensions).

## Cài đặt

Trong vBook, thêm kho extension bằng link:

```text
https://raw.githubusercontent.com/HoangSonLe/vbook-extensions/main/plugin.json
```

rồi cài extension trong danh sách.

| Extension | Nguồn | Loại |
|---|---|---|
| [My Lane](mylane/) | https://hoangsonle.github.io/truyen-hub | Truyện chữ |

## My Lane

Đọc truyện chữ nguyên sang trên [My Lane](https://hoangsonle.github.io/truyen-hub). Site là SPA tĩnh nên extension đọc thẳng các file JSON site đã build, không phải bóc HTML:

| File của site | Script dùng |
|---|---|
| `data/catalog.json` | `home` → `list`, `genre`, `search` |
| `data/stories/<slug>.json` | `detail`, `toc` |
| `data/chapters/<slug>/<n>.json` | `chap` |

- Tab trang chủ: Mới cập nhật, Nổi bật, Đang ra, Hoàn thành. Có danh sách thể loại và tag.
- Tìm kiếm không cần dấu (`tho san` vẫn ra *Thợ Săn Xác Thần*), theo tên, tác giả, thể loại, tag, văn án.
- Dán link truyện hoặc link chương của site (`…/#/truyen/<slug>`, `…/#/doc/<slug>/<n>`) vào vBook để mở truyện.
- Bìa: dùng file `.png` đặt cạnh bìa `.svg` của site (`public/covers/` trong repo truyen-hub).

## Phát triển

Cần Node.js 22+. Không có dependency.

```bash
npm test          # chạy mọi script trên runtime giả lập vBook, gọi site thật
npm run build     # kiểm cú pháp Rhino, đóng gói mylane/plugin.zip, cập nhật plugin.json (kho)
```

`npm test -- --domain http://localhost:4173` để thử với bản `npm run build && npm run preview` của truyen-hub.

Runtime giả lập chỉ mô phỏng phần extension dùng (fetch đồng bộ, `Response`, `load()`, hằng `DOMAIN`), không thay được việc thử trên app. Thử trên điện thoại bằng developer server của vBook: xem [hướng dẫn của darkrai9x](https://github.com/darkrai9x/vbook-extensions#debug-extension-v%E1%BB%9Bi-vs-code).

Phát hành bản sửa: tăng `metadata.version` trong `mylane/plugin.json` → `npm run build` → commit cả `plugin.zip` và `plugin.json` ở gốc. App so `version` để biết có bản mới.
