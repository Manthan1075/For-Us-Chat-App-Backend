import { unlinkSync } from "fs";
import multer from "multer";
import path from "path";

const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    cb(null, path.resolve("../../public/temp"));
  },
  filename: function (req, file, cb) {
    cb(null, Date.now() + "-" + file.originalname);
  },
});

export const deleteLocalFile = async (filePath) => {
  try {
    unlinkSync(filePath);
  } catch (error) {
    console.error("Failed To Delete Local File");
  }
};

export const upload = multer({ storage: storage });
