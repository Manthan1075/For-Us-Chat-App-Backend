import ImageKit from "imagekit";

export async function uploadImage(fileBuffer, folder = "images", originalName = "image") {
  const imageKit = new ImageKit({
    publicKey: process.env.IMAGE_KIT_PUBLIC_KEY,
    privateKey: process.env.IMAGE_KIT_PRIVATE_KEY,
    urlEndpoint: process.env.IMAGE_KIT_URL_ENDPOINT,
  });

  try {

    const safeName = String(originalName || "image").replace(/[^a-zA-Z0-9._-]/g, "_").slice(-100);
    const result = await imageKit.upload({
      file: fileBuffer,
      fileName: `${Date.now()}-${safeName}`,
      folder: folder
    });

    return result;
  } catch (err) {
    console.error("UPLOAD FAILED:", err.message);
    throw err;
  }
}

export async function deleteUploadedImage(fileId) {
  if (!fileId) return;
  const imageKit = new ImageKit({
    publicKey: process.env.IMAGE_KIT_PUBLIC_KEY,
    privateKey: process.env.IMAGE_KIT_PRIVATE_KEY,
    urlEndpoint: process.env.IMAGE_KIT_URL_ENDPOINT,
  });
  await imageKit.deleteFile(fileId);
}
