import fs from "fs";
import ImageKit from "imagekit";
import path from "path";

const imageKit = new ImageKit({
  publicKey: "public_Z+C7wJNDUnLZbxHWnq10BJpaY7A=",
  privateKey: "private_GZP7Te1reNdojC5Ikx6mM3jqJZo=",
  urlEndpoint: "https://ik.imagekit.io/mdzya242z",
});
async function uploadImage(relativePath) {
  try {
    const absolutePath = path.resolve(relativePath);
    console.log("Absolute Path:", absolutePath);

    if (!fs.existsSync(absolutePath)) {
      throw new Error("File not found at: " + absolutePath);
    }

    const fileBuffer = fs.readFileSync(absolutePath);
    const base64File = fileBuffer.toString("base64");
    const response = await imageKit.upload({
      file: base64File,
      fileName: `${Date.now()}-image.png`,
    });

    console.log("Image Uploaded : ", response);

    return response;
  } catch (error) {
    console.error("UPLOAD FAILED ::", error.message);
    throw error;
  }
}


export { uploadImage };