import dotenv from "dotenv";

dotenv.config();

const [{ default: app }, { connectDB }] = await Promise.all([
  import("./app.js"),
  import("./config/db.js"),
]);

const PORT = Number(process.env.PORT) || 5000;

export const startServer = async () => {
  try {
    await connectDB();

    const server = app.listen(PORT, () => {
      console.log(`Server running on port ${PORT}`);
    });

    return server;
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
    throw error;
  }
};

await startServer();