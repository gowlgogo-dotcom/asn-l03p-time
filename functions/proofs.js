const { getStorage } = require("firebase-admin/storage");
const { getApp } = require("firebase-admin/app");
const { createHash } = require("node:crypto");
const sharp = require("sharp");

const bucket = () => {
  const local = process.env.FIREBASE_STORAGE_EMULATOR_HOST;
  if (local) {
    if (!/^(127\.0\.0\.1|localhost):\d+$/.test(local))
      throw Error("Expected local storage");
    return getStorage().bucket("demo-asn.firebasestorage.app");
  }
  const name = getApp().options.storageBucket;
  if (
    ![
      "asn-l03p-time.firebasestorage.app",
      "asn-l03p-time.appspot.com",
    ].includes(name)
  )
    throw Error("Wrong bucket");
  return getStorage().bucket(name);
};

async function decodeImage(data) {
  const match =
    typeof data === "string" &&
    data.length <= 800032 &&
    /^data:image\/(png|jpeg);base64,([a-zA-Z0-9+/]+={0,2})$/.exec(data);
  if (!match) throw Error();
  const input = Buffer.from(match[2], "base64");
  if (input.length > 600000) throw Error();
  const image = sharp(input, { limitInputPixels: 16000000, failOn: "warning" });
  const info = await image.metadata();
  if (info.format !== match[1] || info.pages > 1) throw Error();
  return image
    .rotate()
    .resize({
      width: 2000,
      height: 2000,
      fit: "inside",
      withoutEnlargement: true,
    })
    .flatten({ background: "#fff" })
    .jpeg({ quality: 88 })
    .toBuffer();
}

async function storeProof(ref, order, data) {
  const image = await decodeImage(data).catch(() => {
    throw Object.assign(
      Error("Unggah bukti pembayaran berformat JPG atau PNG, maksimal 600 KB."),
      { public: true },
    );
  });
  const file = bucket().file("proofs/" + ref.id + ".jpg");
  await file.save(image, {
    resumable: false,
    preconditionOpts: { ifGenerationMatch: 0 },
    metadata: { contentType: "image/jpeg", cacheControl: "private,no-store" },
  });
  try {
    const orders = ref.parent,
      proofHash = createHash("sha256").update(image).digest("hex");
    // One open order per member, and one order per transfer receipt.
    await ref.firestore.runTransaction(async (t) => {
      const mine = await t.get(orders.where("uid", "==", order.uid)),
        same = await t.get(orders.where("proofHash", "==", proofHash));
      const reject = (message) => {
        throw Object.assign(Error(message), { public: true });
      };
      if (mine.docs.some((d) => d.data().status === "Menunggu"))
        reject("Transaksi sebelumnya masih menunggu verifikasi admin.");
      if (same.docs.some((d) => d.data().status !== "Ditolak"))
        reject("Bukti transfer ini telah digunakan sebelumnya.");
      t.create(ref, { ...order, proofHash, proofStorage: true });
    });
  } catch (err) {
    // A network failure can happen after the write committed.
    const current = await ref.get();
    if (!current.exists) await file.delete({ ignoreNotFound: true });
    throw err;
  }
}
async function readProof(ref) {
  const order = (await ref.get()).data();
  if (!order) throw Error();
  if (!order.proofStorage)
    return (await ref.firestore.doc("proofs/" + ref.id).get()).data().data;
  const [image] = await bucket()
    .file("proofs/" + ref.id + ".jpg")
    .download();
  return "data:image/jpeg;base64," + image.toString("base64");
}
module.exports = { storeProof, readProof, decodeImage };
