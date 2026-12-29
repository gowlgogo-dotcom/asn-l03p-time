// Soal figural disimpan sebagai teks ringkas, misalnya [[a003,a023,a043,?]].
// Satu lapis = bentuk, isi (0 kosong, 1 gelap, 2 abu), putaran x45 derajat, ukuran 1-3.
// Lapis lain: o0-o7 titik di tepi, d1-d6 jumlah titik. "+" menumpuk lapis, "/" pindah baris.
const figureShapes = {
  t: ["segitiga", "M0-1L.87.6L-.87.6Z"],
  s: ["persegi", "M-.8-.8H.8V.8H-.8Z"],
  p: ["segi lima", "M0-1L.95-.31L.59.81H-.59L-.95-.31Z"],
  c: ["lingkaran", "M-.9 0A.9.9 0 1 1 .9 0A.9.9 0 1 1-.9 0Z"],
  k: ["palang", "M-.3-.95H.3V-.3H.95V.3H.3V.95H-.3V.3H-.95V-.3H-.3Z"],
  a: ["panah", "M0-1L.75-.1H.3V1H-.3V-.1H-.75Z"],
  l: ["bentuk L", "M-.6-.95H-.05V.4H.65V.95H-.6Z"],
  h: ["setengah lingkaran", "M-.95.4A.95.95 0 0 1 .95.4Z"],
};
const figureFills = ["#fff", "#143765", "#9db7dc"],
  figureFillNames = ["kosong", "gelap", "abu-abu"];
function figureLayer(code, round) {
  if (code[0] === "o") {
    const angle = (Number(code[1]) * Math.PI) / 4,
      far = !round && code[1] % 2 ? 29 : 22;
    return [
      `<circle cx="${(Math.sin(angle) * far).toFixed(1)}" cy="${(-Math.cos(angle) * far).toFixed(1)}" r="5" fill="#143765" stroke="#fff"/>`,
      `titik di arah ${code[1] * 45}°`,
    ];
  }
  if (code[0] === "d") {
    const n = Number(code[1]);
    return [
      Array.from({ length: n }, (_, i) => {
        const row = Math.floor(i / 3),
          wide = Math.min(3, n - row * 3);
        return `<circle cx="${((i % 3) - (wide - 1) / 2) * 9}" cy="${n > 3 ? row * 9 - 4.5 : 0}" r="3.4" fill="#143765"/>`;
      }).join(""),
      n + " titik",
    ];
  }
  const [name, path] = figureShapes[code[0]],
    [fill, turn, size] = code.slice(1).split("").map(Number),
    scale = [0, 9, 16, 25][size];
  return [
    `<path d="${path}" transform="rotate(${turn * 45}) scale(${scale})" fill="${figureFills[fill]}" stroke="#143765" stroke-width="${2 / scale}" stroke-linejoin="round"/>`,
    `${name} ${figureFillNames[fill]}${turn ? ` diputar ${turn * 45}°` : ""}`,
  ];
}
function figure(code) {
  const rows = code.split("/").map((row) => row.split(",")),
    wide = Math.max(...rows.map((row) => row.length)),
    names = [];
  const cells = rows.flatMap((row, y) =>
    row.map((cell, x) => {
      const at = `<g transform="translate(${x * 76 + 38} ${y * 76 + 38})">`;
      if (cell === "*") {
        names.push("menjadi");
        return `${at}<path d="M-14 0H12M4-8L13 0L4 8" fill="none" stroke="#143765" stroke-width="3"/></g>`;
      }
      const layers =
        cell === "?"
          ? [
              [
                '<text y="10" text-anchor="middle" font-size="30" font-weight="700" fill="#143765">?</text>',
                "yang ditanyakan",
              ],
            ]
          : cell
              .split("+")
              .map((layer) => figureLayer(layer, cell.includes("c")));
      names.push(layers.map((l) => l[1]).join(" dengan "));
      return `${at}<rect x="-36" y="-36" width="72" height="72" rx="6" fill="#fff" stroke="#c4d0e2"/>${layers.map((l) => l[0]).join("")}</g>`;
    }),
  );
  return `<svg class="figure" role="img" aria-label="${names.join("; ")}" viewBox="0 0 ${wide * 76} ${rows.length * 76}" style="width:${wide * 76}px">${cells.join("")}</svg>`;
}
// Escaped text with figures drawn in place.
function rich(text) {
  const layer = "(?:[tspckalh][0-2][0-7][1-3]|o[0-7]|d[1-6])",
    cell = `(?:${layer}(?:\\+${layer})*|[?*])`;
  return esc(text).replace(
    new RegExp(`\\[\\[(${cell}(?:[,/]${cell})*)\\]\\]`, "g"),
    (_, code) => figure(code),
  );
}
