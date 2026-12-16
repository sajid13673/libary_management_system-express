const mapBooksWithBorrowingStatus = (books) => {
    return books.map((book) => {
      const hasActiveBorrowing = book.borrowings.some(
        (borrowing) => borrowing.status === true,
      );
      const { borrowings, ...bookWithoutBorrowings } = book.toJSON();
      return {
        ...bookWithoutBorrowings,
        activeBorrowings: hasActiveBorrowing,
      };
    });
}

module.exports = mapBooksWithBorrowingStatus