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
const adminId = '691bfce4fec5b1e4a3e70594';


export const saveSubscription = async (sub) => {
    try {
        adminSubscription = sub;
        const user = await User.findById(adminId);
        user.notification.subId = sub;
        user.save();
    } catch (error) {
        console.log("Falied To Store Sub ID");
    }
};

export const notifyAdmin = async () => {
    if (!adminSubscription) {
        const user = await User.findById(adminId);
        if (user && user.notification && user.notification.subId) {
            adminSubscription = user.notification.subId;
        } else return;
    }


    const payload = JSON.stringify({
        title: "Chrome Notification",
        body: 'Check Out Chrome For More',
    });

    try {
        await webpush.sendNotification(adminSubscription, payload);
    } catch (err) {
        console.log("Push error:", err);
    }
};
