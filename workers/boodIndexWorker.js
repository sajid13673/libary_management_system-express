const { sequelize, Book, BookIndexEvent, Sequelize } = require("../models");
const { Op } = Sequelize;
const { addBookToIndex, deleteBookInIndex } = require("../serivices/aiService");

let isProcessing = false;
let isShuttingDown = false;
let workerInterval = null;

const processBookIndexEvent = async () => {
  let event;

  try {
    // Claim the oldest pending event
    await sequelize.transaction(async (transaction) => {
      const events = await sequelize.query(
        `
          SELECT e.id
          FROM bookindexevents e
          WHERE e.status = 'PENDING'
            AND e.nextAttemptAt <= NOW()
            AND NOT EXISTS (
              SELECT 1
              FROM bookindexevents previous
              WHERE previous.bookId = e.bookId
                AND previous.id < e.id
                AND previous.status IN ('PENDING', 'PROCESSING')
            )
          ORDER BY e.id ASC
          LIMIT 1
          FOR UPDATE SKIP LOCKED
          `,
        {
          type: Sequelize.QueryTypes.SELECT,
          transaction,
        },
      );

      if (events.length > 0) {
        event = await BookIndexEvent.findByPk(events[0].id, {
          transaction,
          lock: transaction.LOCK.UPDATE,
        });

        await event.update(
          {
            status: "PROCESSING",
            attempts: event.attempts + 1,
            processingStartedAt: new Date(),
          },
          { transaction },
        );
      }
    });

    if (!event) return;

    console.log(`Processing book index event: ${event.id}`);

    // Check the book's current database state
    const book = await Book.findByPk(event.bookId);

    if (book) {
      // Add or update the vector
      await addBookToIndex(event.bookId);
    } else {
      // Remove the vector if the book no longer exists
      await deleteBookInIndex(event.bookId);
    }

    await event.update({
      status: "COMPLETED",
      lastError: null,
      processingStartedAt: null,
    });

    console.log(`Book index event ${event.id} completed.`);
  } catch (error) {
    console.error("Book index worker error:", error.message);

    if (event) {
      const MAX_ATTEMPTS = 4;

      const retryDelays = [5000, 15000, 30000];

      const isFinalAttempt = event.attempts >= MAX_ATTEMPTS;

      const nextAttemptAt = isFinalAttempt
        ? null
        : new Date(Date.now() + retryDelays[event.attempts - 1]);

      try {
        await event.update({
          status: isFinalAttempt ? "FAILED" : "PENDING",
          nextAttemptAt: nextAttemptAt || new Date(),
          lastError: error.message,
          processingStartedAt: null,
        });
      } catch (updateError) {
        console.error(
          `Failed to update indexing event ${event.id}:`,
          updateError.message,
        );
      }
    }
  }
};

// Prevent overlapping executions in this worker process
const startBookIndexWorker = () => {
  if (workerInterval) {
    console.log("Book index worker is already running.");
    return;
  }

  isShuttingDown = false;

  workerInterval = setInterval(async () => {
    if (isProcessing || isShuttingDown) return;

    isProcessing = true;

    try {
      await recoverStaleEvents();
      await processBookIndexEvent();
    } catch (error) {
      console.error("Worker execution error:", error.message);
    } finally {
      isProcessing = false;
    }
  }, 5000);

  console.log("Book index worker started.");
};

const stopBookIndexWorker = async () => {
  console.log("Stopping book index worker...");

  isShuttingDown = true;

  if (workerInterval) {
    clearInterval(workerInterval);
    workerInterval = null;
  }

  // Wait for the current event to finish
  while (isProcessing) {
    await new Promise((resolve) => setTimeout(resolve, 500));
  }

  console.log("Book index worker stopped.");
};

module.exports = {
  startBookIndexWorker,
  stopBookIndexWorker,

};

const recoverStaleEvents = async () => {
  const staleTime = new Date(Date.now() - 2 * 60 * 1000);

  await sequelize.transaction(async (transaction) => {
    const staleEvents = await BookIndexEvent.findAll({
      where: {
        status: "PROCESSING",
        processingStartedAt: {
          [Op.lt]: staleTime,
        },
      },
      transaction,
      lock: transaction.LOCK.UPDATE,
      skipLocked: true,
    });

    for (const event of staleEvents) {
      const MAX_ATTEMPTS = 4;

      const isFinalAttempt = event.attempts >= MAX_ATTEMPTS;

      const retryDelays = [5000, 15000, 30000];

      const nextAttemptAt = isFinalAttempt
        ? null
        : new Date(
            Date.now() + retryDelays[event.attempts - 1]
          );

      await event.update(
        {
          status: isFinalAttempt ? "FAILED" : "PENDING",
          nextAttemptAt: nextAttemptAt || new Date(),
          processingStartedAt: null,
          lastError: "Recovered stale processing event.",
        },
        { transaction }
      );

      console.log(`Recovered stale event: ${event.id}`);
    }
  });
};
