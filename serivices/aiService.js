const axios = require("axios");

const AI_SERVICE_URL = process.env.AI_SERVICE_URL;

const searchBooks = async (query, top_k = 5) => {
  try {
    const response = await axios.post(
      `${AI_SERVICE_URL}/search`,
      {
        query,
        top_k,
      },
      {
        timeout: 30000,
      },
    );

    return response.data;
  } catch (error) {
    console.error("AI Service Error:", error.response?.data || error.message);

    throw new Error("Semantic search service is unavailable");
  }
};

module.exports = {
  searchBooks,
};
