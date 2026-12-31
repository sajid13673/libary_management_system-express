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


const addBookToIndex = async (bookId) => {
  try {
    const response = await axios.post(
      `${AI_SERVICE_URL}/books/${bookId}/index`,
    );

    return response.data;
  } catch (error) {
    console.error(
      `Failed to add book ${bookId} to semantic index:`,
      error.message,
    );

    throw error;
  }
};

const updateBookInIndex = async (bookId) => {
  try {
    const response = await axios.put(
      `${AI_SERVICE_URL}/books/${bookId}/index`
    );

    return response.data;
  } catch (error) {
    console.error(
      `Failed to update book ${bookId} in semantic index:`,
      error.message
    );

    throw error;
  }
};

const deleteBookInIndex = async (bookId) => {
  try {
    const response = await axios.delete(
      `${AI_SERVICE_URL}/books/${bookId}/index`
    );

    return response.data;
  } catch (error) {
    console.error(
      `Failed to delete book ${bookId} from semantic index:`,
      error.message
    );

    throw error;
  }
};



module.exports = {
  searchBooks,
  addBookToIndex,
  updateBookInIndex,
  deleteBookInIndex
};
