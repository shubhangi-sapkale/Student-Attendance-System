const mongoose = require("mongoose");
const subjectSchema = new mongoose.Schema({name:{type:String,required:true,trim:true},code:{type:String,required:true,trim:true,uppercase:true},class:{type:String,required:true,trim:true},division:{type:String,required:true,trim:true},createdAt:{type:Date,default:Date.now}},{timestamps:false});
subjectSchema.index({code:1,class:1,division:1},{unique:true});
module.exports=mongoose.model("Subject",subjectSchema);
