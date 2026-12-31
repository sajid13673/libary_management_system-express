const express = require('express');
const app = express();
const sequelize = require('./config/database')
const authRoutes = require('./routes/authRoutes')
const bookRoutes = require('./routes/bookRoutes')
const memberRoutes = require('./routes/memberRoutes')
const borrowingRoutes = require('./routes/borrowingRoutes')
const fineRoutes = require('./routes/fineRoutes')
const paymentRoutes = require('./routes/paymentRoutes')
const categoryRoutes = require('./routes/categoryRoutes')
const semanticSearchRoutes = require('./routes/semanticSearchRoutes')
const path = require('path');
const authMiddleware = require('./middlewares/authMiddleware')
const clearExpiredTokens = require('./utils/clearExpiredTokens') 
const cron = require('node-cron');
const updateFines = require('./utils/updateFines')
const cookieParser = require("cookie-parser");
const cors = require("cors");
const { startBookIndexWorker, stopBookIndexWorker } = require('./workers/boodIndexWorker');
const port =process.env.PORT ;

app.use(express.json());
app.use(cookieParser());
app.use(
  cors({
    origin: process.env.FRONTEND_URL,
    credentials: true,
  })
);

app.use(express.urlencoded({ extended: true }));
app.use('/api', authRoutes);
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));
app.use(authMiddleware)
app.use('/api/books', bookRoutes);
app.use('/api/members', memberRoutes);
app.use('/api/borrowings', borrowingRoutes);
app.use('/api/fines', fineRoutes);
app.use('/api/payments', paymentRoutes);
app.use('/api/categories', categoryRoutes);
app.use('/api/semantic-search', semanticSearchRoutes);

//Scheduled task to clear the expired blacklisted tokens
cron.schedule('0 0 * * *', clearExpiredTokens);
//Scheduled task to update Fines every day at 12.05
cron.schedule('5 0 * * *', updateFines);

let server;

sequelize.sync()
  .then(() => {
    console.log('Database synced');

    server = app.listen(port, () => {
      console.log(`Server is running on http://localhost:${port}`);

      startBookIndexWorker();
    });
  })
  .catch(err => {
    console.error('Unable to connect to the database:', err);
    process.exit(1);
  });

let isShuttingDown = false;

const shutdown = async (signal) => {
  if (isShuttingDown) return;

  isShuttingDown = true;

  console.log(`${signal} received. Starting graceful shutdown...`);

  const shutdownTimer = setTimeout(() => {
    console.error("Graceful shutdown timed out. Forcing application exit.");
    process.exit(1);
  }, 30000);

  try {
    await stopBookIndexWorker();

    server.close(async (error) => {
      if (error) {
        console.error("Error closing HTTP server:", error);
        process.exit(1);
      }

      console.log("HTTP server closed.");

      try {
        await sequelize.close();
        console.log("Database connection closed.");

        clearTimeout(shutdownTimer);
        process.exit(0);
      } catch (error) {
        console.error("Error closing database connection:", error);
        process.exit(1);
      }
    });

  } catch (error) {
    console.error("Error during shutdown:", error);
    process.exit(1);
  }
};

process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));