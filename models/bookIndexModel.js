'use strict';

const { Model } = require('sequelize');

module.exports = (sequelize, DataTypes) => {
  class BookIndexEvent extends Model {
    static associate(models) {
        
    }
  }

  BookIndexEvent.init(
    {
      bookId: {
        type: DataTypes.INTEGER,
        allowNull: false,
      },

      eventType: {
        type: DataTypes.ENUM("CREATE", "UPDATE", "DELETE"),
        allowNull: false,
      },

      status: {
        type: DataTypes.ENUM("PENDING", "PROCESSING", "COMPLETED", "FAILED"),
        allowNull: false,
        defaultValue: "PENDING",
      },

      attempts: {
        type: DataTypes.INTEGER,
        allowNull: false,
        defaultValue: 0,
      },

      lastError: {
        type: DataTypes.TEXT,
        allowNull: true,
      },
      nextAttemptAt: {
        type: DataTypes.DATE,
        allowNull: false,
        defaultValue: DataTypes.NOW,
      },
      processingStartedAt: {
        type: DataTypes.DATE,
        allowNull: true,
      },
    },
    {
      sequelize,
      modelName: "BookIndexEvent",
      tableName: "bookindexevents",
    },
  );

  return BookIndexEvent;
};