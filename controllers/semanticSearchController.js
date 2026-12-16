const aiService = require("../serivices/aiService");
const { Book, Image, Borrowing } = require("../models");

const semanticSearch = async (req, res) => {
  try {
    const { query, top_k = 5 } = req.body;

    if (!query || typeof query !== "string" || !query.trim()) {
      return res.status(400).json({
        message: "A valid search query is required",
      });
    }

    const limit = Number(top_k);

    if (!Number.isInteger(limit) || limit < 1 || limit > 20) {
      return res.status(400).json({
        message: "top_k must be an integer between 1 and 20",
      });
    }

    const semanticResults = await aiService.searchBooks(query.trim(), limit);
    const ids = semanticResults?.results?.map((book) => book.book_id) || [];

    // 1. Avoid hitting the database if no matches were found
    if (ids.length === 0) {
      return [];
    }

    const books = await Book.findAll({
      where: { id: ids },
      attributes: { exclude: ["updatedAt"] },
      include: [
        {
          model: Image,
          as: "images",
          attributes: ["id", "url"],
        },
        {
          model: Borrowing,
          as: "borrowings",
        },
      ],
    });

    // 2. Preserve the semantic relevance order returned by aiService
    const bookMap = new Map(books.map((book) => [book.id, book]));
    const orderedBooks = ids.map((id) => bookMap.get(id)).filter(Boolean); // Guards against IDs existing in vector DB but deleted from MySQL

    const booksWithBorrowingStatus = orderedBooks.map((book) => {
      const hasActiveBorrowing = book.borrowings.some(
        (borrowing) => borrowing.status === true,
      );
      const { borrowings, ...bookWithoutBorrowings } = book.toJSON();
      return {
        ...bookWithoutBorrowings,
        activeBorrowings: hasActiveBorrowing,
      };
    });

    return res.status(200).json(booksWithBorrowingStatus);
  } catch (error) {
    console.error("Semantic Search Error:", error.message);

    return res.status(503).json({
      message: "Semantic search is currently unavailable",
    });
  }
};

module.exports = {
  semanticSearch,
};
