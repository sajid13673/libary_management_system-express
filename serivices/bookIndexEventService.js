const { BookIndexEvent } = require("../models");

const createBookIndexEvent = async (bookId, eventType, transaction) => {
  return await BookIndexEvent.create(
    {
      bookId,
      eventType,
      status: "PENDING",
    },
    { transaction }
  );
};

module.exports = {
  createBookIndexEvent,
};