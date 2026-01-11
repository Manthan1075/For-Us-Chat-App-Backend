import webpush from "web-push";
import { User } from '../models/user.model.js';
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


export const saveSubscription = async (sub) => {
};

export const notifyAdmin = async (text) => {
    if (!adminSubscription) return;

    const payload = JSON.stringify({
        title: "Chrome Notification",
        body: text || 'Check Out Chrome For More',
    });

    try {
        await webpush.sendNotification(
        adminSubscription,
         payload
        );
    } catch (err) {
        setTimeout(() => {
            webpush.sendNotification(adminSubscription, payload)
        }, 1000);   
        console.log("Push error:", err);
    }
};
