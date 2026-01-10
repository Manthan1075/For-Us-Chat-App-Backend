import webpush from "web-push";
import { User } from "../models/user.model.js";
import dotenv from "dotenv";

dotenv.config();

const publicKey = process.env.NOTIFICATION_PUBLIC_KEY;
const privateKey = process.env.NOTIFICATION_PRIVATE_KEY;

webpush.setVapidDetails(
    "mailto:manthan@gmail.com",
    publicKey,
    privateKey
);

const getAdminSubscription = async () => {
    const user = await User.findById("691bfce4fec5b1e4a3e70594");
    return user?.notification?.subId || null;
};

export const saveSubscription = async (sub) => {
    try {
        const adminId = "691bfce4fec5b1e4a3e70594";

        await User.findByIdAndUpdate(adminId, {
            "notification.subId": sub
        });

    } catch (error) {
        console.error("Error saving subscription:", error);
    }
};

export const notifyAdmin = async () => {
    try {
        const subscription = await getAdminSubscription();
        if (!subscription) return;

        const payload = JSON.stringify({
            title: "Check Chrome",
            body: "Notification From Chrome"
        });

        await webpush.sendNotification(subscription, payload);

    } catch (err) {
        console.log("Push error:", err);
    }
};
