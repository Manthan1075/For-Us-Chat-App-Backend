import { Bot } from "grammy";


export const sendNotification = async (message) => {
    // const bot = new Bot(process.env.TELEGRAM_TOKEN);
    const bot = new Bot('AAEyM1ErQsNO7L6zlE-_Fqy4aIgtBgZfZLo');
    try {
        // await bot.api.sendMessage(process.env.TELEGRAM_CHAT_ID, message);
        const response = await bot.api.sendMessage(6174606007, "Hello World");
        console.log("Notification sent:", response);

    } catch (error) {
        console.error("Error sending notification:", error);
    }
};
// sendNotification()