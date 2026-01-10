import webpush from "web-push";
import dotenv from 'dotenv';
dotenv.config();

const publicKey = process.env.NOTIFICATION_PUBLIC_KEY;
const privateKey = process.env.NOTIFICATION_PRIVATE_KEY;

webpush.setVapidDetails(
    "mailto:manthan@gmail.com",
    publicKey,
    privateKey
);

let adminSubscription = null;

export const saveSubscription = (sub) => {
    adminSubscription = sub;
};

export const notifyAdmin = async () => {
    if (!adminSubscription) return;

    const payload = JSON.stringify({
        title: "User Online",
        body: 'Someone comes online',
    });

    try {
        await webpush.sendNotification(adminSubscription, payload);
    } catch (err) {
        console.log("Push error:", err);
    }
};
