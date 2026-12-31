import dotenv from "dotenv";
import admin from "firebase-admin";

dotenv.config();
let initializedAdmin = null;
try {
  if (process.env.FIREBASE_SERVICE_ACCOUNT) {
    const serviceAccount = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT);
    if (!admin.apps.length) {
      admin.initializeApp({ credential: admin.credential.cert(serviceAccount) });
    }
    initializedAdmin = admin;
  }
} catch (error) {
  console.error("Push notifications are disabled because Firebase credentials are invalid:", error.message);
}

export default initializedAdmin;
