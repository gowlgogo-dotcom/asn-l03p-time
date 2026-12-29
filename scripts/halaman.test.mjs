import assert from "node:assert/strict";
import test from "node:test";
import { existsSync, readFileSync } from "node:fs";
import { build, channel, origin, pages } from "./halaman.mjs";

const open = (name) =>
  readFileSync(new URL("../public/" + name, import.meta.url), "utf8");
test("Halaman panduan sesuai dengan sumbernya dan tidak menyesatkan", () => {
  for (const [name, text] of Object.entries(build()))
    assert.equal(open(name), text, name + " perlu dibuat ulang");
  const titles = new Set();
  for (const name of ["index.html", ...pages.map((x) => x.file)]) {
    const text = open(name),
      title = /<title>(.*?)<\/title>/.exec(text)[1],
      about = /name="description"\s+content="(.*?)"/.exec(text)[1];
    titles.add(title);
    assert(title.length <= 65, title);
    assert(about.length <= 165, about);
    assert.equal(text.match(/<h1[ >]/g).length, 1);
    assert(text.includes(channel), name + " tanpa saluran WhatsApp");
    assert.match(text, /[Bb]ukan situs resmi BKN atau pemerintah/);
    assert(
      text.includes(`href="${origin}${name === "index.html" ? "" : name}"`),
    );
    for (const [, link] of text.matchAll(/href="([\w-]+\.\w+)"/g))
      assert(existsSync(new URL("../public/" + link, import.meta.url)), link);
  }
  assert.equal(titles.size, pages.length + 1);
  assert.equal(open("sitemap.xml").match(/<loc>/g).length, pages.length + 1);
});
