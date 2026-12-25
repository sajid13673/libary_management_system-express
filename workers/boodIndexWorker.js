const { sequelize, Book, BookIndexEvent, Sequelize } = require("../models");
const { Op } = Sequelize;
const { addBookToIndex, deleteBookInIndex } = require("../serivices/aiService");

let isProcessing = false;

const processBookIndexEvent = async () => {
  let event;

  try {
    // Claim the oldest pending event
    await sequelize.transaction(async (transaction) => {
      event = await BookIndexEvent.findOne({
        where: {
          status: "PENDING",
          nextAttemptAt: {
            [Op.lte]: new Date(),
          },
        },
        order: [["createdAt", "ASC"]],
        transaction,
        lock: transaction.LOCK.UPDATE,
        // skipLocked: true,
      });

      if (event) {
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

      await event.update({
        status: isFinalAttempt ? "FAILED" : "PENDING",
        nextAttemptAt: nextAttemptAt || new Date(),
        lastError: error.message,
        processingStartedAt: null,
      });
    }
  }
};

// Prevent overlapping executions in this worker process
const startBookIndexWorker = () => {
  setInterval(async () => {
    if (isProcessing) return;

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

module.exports = {
  startBookIndexWorker,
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
