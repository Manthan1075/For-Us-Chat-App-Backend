import fs from "fs";
import path from "path";
import ImageKit from "imagekit";
import { deleteLocalFile } from "../middleware/multer.middleware.js";


export async function uploadImage(filePath) {
  const imageKit = new ImageKit({
    publicKey: process.env.IMAGE_KIT_PUBLIC_KEY,
    privateKey: process.env.IMAGE_KIT_PRIVATE_KEY,
    urlEndpoint: process.env.IMAGE_KIT_URL_ENDPOINT,
  });
  const absolute = path.resolve(filePath);

  try {
    if (!fs.existsSync(absolute)) {
      throw new Error("File not found: " + absolute);
    }

    const base64 = fs.readFileSync(absolute, { encoding: "base64" });

    const result = await imageKit.upload({
      file: base64,
      fileName: `${Date.now()}-${path.basename(filePath)}`,
    });

    return result;
  } catch (err) {
    console.error("UPLOAD FAILED:", err.message);
    throw err;
  } finally {
    deleteLocalFile(filePath);
  }
}
