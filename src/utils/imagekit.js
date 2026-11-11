import fs from "fs";
import path from "path";
import ImageKit from "imagekit";
import { deleteLocalFile } from "../middleware/multer.middleware.js";


export async function uploadImage(fileBuffer, folder = "images") {
  const imageKit = new ImageKit({
    publicKey: process.env.IMAGE_KIT_PUBLIC_KEY,
    privateKey: process.env.IMAGE_KIT_PRIVATE_KEY,
    urlEndpoint: process.env.IMAGE_KIT_URL_ENDPOINT,
  });

  try {

    const result = await imageKit.upload({
      file: fileBuffer,
      fileName: `${Date.now()}-${fileBuffer.originalname}`,
      folder: folder
    });

    return result;
  } catch (err) {
    console.error("UPLOAD FAILED:", err.message);
    throw err;
  }
}
