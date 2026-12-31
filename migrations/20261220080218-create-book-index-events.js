"use strict";

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable("bookindexevents", {
      id: {
        type: Sequelize.INTEGER,
        autoIncrement: true,
        primaryKey: true,
        allowNull: false,
      },

      bookId: {
        type: Sequelize.INTEGER,
        allowNull: false,
      },

      eventType: {
        type: Sequelize.ENUM("CREATE", "UPDATE", "DELETE"),
        allowNull: false,
      },

      status: {
        type: Sequelize.ENUM(
          "PENDING",
          "PROCESSING",
          "COMPLETED",
          "FAILED"
        ),
        defaultValue: "PENDING",
        allowNull: false,
      },

      attempts: {
        type: Sequelize.INTEGER,
        defaultValue: 0,
        allowNull: false,
      },

      lastError: {
        type: Sequelize.TEXT,
        allowNull: true,
      },

      createdAt: {
        type: Sequelize.DATE,
        allowNull: false,
        defaultValue: Sequelize.literal("CURRENT_TIMESTAMP"),
      },

      updatedAt: {
        type: Sequelize.DATE,
        allowNull: false,
        defaultValue: Sequelize.literal(
          "CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP"
        ),
      },
    });

    await queryInterface.addIndex("bookindexevents", ["status", "createdAt"]);
  },

  async down(queryInterface) {
    await queryInterface.dropTable("bookindexevents");
  },
};