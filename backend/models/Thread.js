import mongoose from "mongoose";

const MessageSchema = new mongoose.Schema({
  role: {
    type: String,
    enum: ["user", "assistant"],
    required: true
  },
  content: {
    type: String,
    required: true
  },
  citedClauses: {
    type: Array,
    default: []
  },
  outOfScope: {
    type: Boolean,
    default: false
  },
  timestamp: {
    type: Date,
    default: Date.now
  }
});

const ThreadSchema = new mongoose.Schema({
  threadId: {
    type: String,
    required: true,
    unique: true
  },
  title: {
    type: String,
    default: "New Consultation"
  },
  userProfile: {
    language: { type: String, default: "en" },
    dialectLabel: { type: String, default: "English" },
    mode: { type: String, enum: ["VOICE_FIRST", "WORKSPACE"], default: "WORKSPACE" },
    state: { type: String, default: "" },
    district: { type: String, default: "" },
    areaType: { type: String, default: "" },
    ageGroup: { type: String, default: "" },
    workRole: { type: String, default: "" },
    topic: { type: String, default: "" },
    simpleLanguage: { type: Boolean, default: false }
  },
  selectedHelplines: {
    type: [String],
    default: ["112", "181", "15100"]
  },
  messages: [MessageSchema],
  createdAt: {
    type: Date,
    default: Date.now
  },
  updatedAt: {
    type: Date,
    default: Date.now
  }
});

export default mongoose.model("Thread", ThreadSchema);
