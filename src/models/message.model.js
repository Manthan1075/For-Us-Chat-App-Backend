import mongoose from "mongoose";

const messageSchema = new mongoose.Schema({
    text : {
        type : String,
        required : true
    },
    sender : {
        type : mongoose.Schema.Types.ObjectId,
        ref : "User"
    },
    receiver : {
        type : mongoose.Schema.Types.ObjectId,
        ref : "User"    
    },
    reaction : {
        type : String
    },
    isSeen : {
        type : Boolean,
        default : false
    },
    isHighlighted:{
        type : Boolean,
        default : false
    },
    isDelivered: {
        type : Boolean,
        default : false
    },
    isDeleted: {
        type : Boolean,
        default : false
    },
    isEdited : {
        type : Boolean,
        default : false
    },
    edits : [{
        type : String,
    }],
    repliedOf : {
        type : mongoose.Schema.Types.ObjectId,
        ref : "Message",
        default : null
    },
    image : {
        type : String,
        default : null
    },
    seenAt: {
        type : Date,
    },

},{timestamps:true})

export const Message = mongoose.model("Message",messageSchema)