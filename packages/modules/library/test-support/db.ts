import mongoose from "mongoose";

const DEFAULT_MONGO_URL = "mongodb://localhost:27017";
const NAME_SUFFIX_CHARS = 8;

export function useTestDatabase(label: string): { setup: () => Promise<void>; teardown: () => Promise<void> } {
  return {
    setup: async () => {
      const name = `appwright_modules_${label}_${crypto.randomUUID().slice(0, NAME_SUFFIX_CHARS)}`;
      const uri = `${process.env.MODULES_TEST_MONGO_URL ?? DEFAULT_MONGO_URL}/${name}`;
      process.env.MONGODB_URI = uri;
      await mongoose.connect(uri, { bufferCommands: false });
      await Promise.all(Object.values(mongoose.models).map((model) => model.init()));
    },
    teardown: async () => {
      await mongoose.connection.dropDatabase();
      await mongoose.disconnect();
    },
  };
}
