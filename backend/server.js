import express from "express";
import "dotenv/config";
import cors from "cors";
import mongoose from "mongoose";
import chatRoutes from "./routes/chat.js";
import helplineRoutes from "./routes/helplines.js";
import pdfRoutes from "./routes/pdf.js";

const app = express();
const PORT = process.env.PORT || 8080;

app.use(cors());
app.use(express.json());

app.get("/api/health", (req, res) => {
  res.json({
    status: "ok",
    app: "Abhaya",
    dbConnected: mongoose.connection.readyState === 1
  });
});

app.use("/api", chatRoutes);
app.use("/api", helplineRoutes);
app.use("/api", pdfRoutes);

const connectDB = async () => {
  if (!process.env.MONGODB_URI) {
    console.log("MONGODB_URI not set — running with in-memory thread storage.");
    return;
  }
  try {
    await mongoose.connect(process.env.MONGODB_URI);
    console.log("Connected to MongoDB!");
  } catch (err) {
    console.log("MongoDB connection failed — falling back to in-memory storage:", err.message);
  }
};

app.listen(PORT, () => {
  console.log(`Abhaya backend running on http://localhost:${PORT}`);
  connectDB();
});
