import mongoose from "mongoose";

export async function connectDb(): Promise<typeof mongoose> {
  if (mongoose.connection.readyState === 1) return mongoose;
  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error("MONGODB_URI is not set for the module tests");
  return mongoose.connect(uri, { bufferCommands: false });
}
