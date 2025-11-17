import { Server } from "socket.io";
import cors from 'cors'

export default socketHandler = (server) => {
    const io = new Server(server,{
        cors: {
            origin: "*",
            methods: ["GET", "POST"]
        }
    });

    io.on("connection",(socket) => {
        
    })

}