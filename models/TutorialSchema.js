// ================= Tutorials (user manuals) =================
// One row per user manual (e.g. "Lead Management") with its PDF.
// The PDF is stored in the database (fileData), so it survives deploys; it is only served through the API with a permission check.
// Manuals uploaded before that have fileData = NULL and their PDF in uploads/tutorials/<fileName>.
// Tables: sql/tutorials.sql, sql/tutorials_file_data.sql
import { DataTypes } from "sequelize";
import { sequelize } from "../db.js";

export const TUTORIAL_STATUS = Object.freeze(["Active", "Inactive"]);

const Tutorial = sequelize.define(
  "Tutorial",
  {
    app_id: { type: DataTypes.INTEGER, allowNull: false },
    title: { type: DataTypes.STRING(150), allowNull: false }, // manual name, unique per app
    description: { type: DataTypes.STRING(500), allowNull: true },
    fileName: { type: DataTypes.STRING(255), allowNull: false }, // file id (older manuals: name in uploads/tutorials/)
    originalName: { type: DataTypes.STRING(255), allowNull: true }, // name of the file the admin uploaded
    fileSize: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 }, // bytes
    fileData: { type: DataTypes.BLOB("long"), allowNull: true }, // the PDF; never loaded unless asked for (see scopes)
    sortOrder: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 }, // lower first
    status: { type: DataTypes.ENUM(...TUTORIAL_STATUS), allowNull: false, defaultValue: "Active" },
    createdBy: { type: DataTypes.STRING, allowNull: true },
    updatedBy: { type: DataTypes.STRING, allowNull: true },
  },
  {
    timestamps: true,
    tableName: "tutorials",
    indexes: [{ unique: true, fields: ["app_id", "title"], name: "uq_tutorial_title" }],
    // Lists never load the PDF bytes, only whether they are there; Tutorial.scope("withFile") loads them
    defaultScope: {
      attributes: { exclude: ["fileData"], include: [[sequelize.literal("fileData IS NOT NULL"), "hasFileData"]] },
    },
    scopes: { withFile: { attributes: { include: ["fileData"] } } },
  },
);

export { Tutorial };
