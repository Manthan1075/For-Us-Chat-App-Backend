import mongoose from 'mongoose'

const userSchema = new mongoose.Schema({
    username : {
        type : String,
        required : true,
        unique : true,
    },
    password : {
        type: String,
        required : true,
    },
    profilePhoto: {
        type : String,
    },
    isOnline : {
        type : Boolean,
        default : false,
    },
    lastSeen : {
        type : Date,
    },
    Bio : {
        type : String,
    },
    isNotificationOn : {
        type : Boolean,
        default :true
    },
},{timestamps:true})


export const User = mongoose.model("User",userSchema)
