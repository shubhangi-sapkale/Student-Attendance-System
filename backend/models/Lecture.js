const mongoose=require("mongoose");
const lectureSchema=new mongoose.Schema({subjectId:{type:mongoose.Schema.Types.ObjectId,ref:"Subject",required:true},teacherId:{type:mongoose.Schema.Types.ObjectId,ref:"User",required:true},class:{type:String,required:true,trim:true},division:{type:String,required:true,trim:true},dayOfWeek:{type:Number,min:0,max:6,required:true},lectureNumber:{type:Number,required:true,min:1},startTime:{type:String,required:true},endTime:{type:String,required:true},durationMinutes:{type:Number,default:60,min:1},room:{type:String,trim:true},active:{type:Boolean,default:true},createdAt:{type:Date,default:Date.now}});
lectureSchema.index({class:1,division:1,dayOfWeek:1,lectureNumber:1},{unique:true});
module.exports=mongoose.model("Lecture",lectureSchema);
