# For Us Chat App backend

Express, Socket.IO, and MongoDB API for the chat application.

## Configuration

For Render, deploy the repository's `render.yaml` Blueprint, or create a Node web service with root directory `Backend`, build command `npm ci`, start command `npm start`, and health check `/check-status`. Render provides `PORT` automatically.

Set these environment variables in Render (use the production Vercel origin, with no trailing slash):

```env
MONGO_URI=mongodb+srv://...
CLIENT_URL=https://your-app.vercel.app
INITIAL_ADMIN_USERNAME=your-admin-name
INITIAL_ADMIN_PASSWORD=a-long-random-password
IMAGE_KIT_PUBLIC_KEY=
IMAGE_KIT_PRIVATE_KEY=
IMAGE_KIT_URL_ENDPOINT=
```

For a new database with no users, set the initial admin variables (password at least 10 characters) to create the first administrator at startup. They are ignored once any account exists. Remove these two variables after the first successful deploy. On startup, old plaintext passwords are upgraded to scrypt hashes before the server accepts requests.

ImageKit keys are required for image and drawing uploads. Without them, text chat works but media uploads fail. Push notifications are optional; set Firebase service-account JSON in Render's secret environment variables and provide the web Firebase values in Vercel.

`CLIENT_URL` may contain comma-separated exact frontend origins (for example the production Vercel URL and a preview URL). Keep it limited to origins you control.

## Run

Run `npm install`, then `npm run dev` for local development or `npm start` for production.
