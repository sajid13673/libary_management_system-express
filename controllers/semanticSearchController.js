const aiService = require("../serivices/aiService");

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

    const results = await aiService.searchBooks(query.trim(), limit);

    return res.status(200).json(results);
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
